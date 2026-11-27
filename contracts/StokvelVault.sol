// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title StokvelVault
/// @notice Community savings groups with on-chain rules. Funds can ONLY leave a group
///         through a payout proposal that has reached the group's approval threshold.
///         There is no admin withdrawal, no owner backdoor, and no upgrade path.
/// @dev Hackathon prototype. Not audited. Test tokens only.
contract StokvelVault is ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ───────────────────────────── Types ─────────────────────────────

    enum PayoutMethod {
        Proposal, // any contributing member proposes a payout to a member; the group votes
        Rotating // fixed rotation: one member per cycle, funded by that cycle's contributions
    }

    struct CreateParams {
        string name;
        string description;
        uint256 contributionAmount;
        uint64 frequencySeconds; // informational schedule (weekly = 604800, monthly ~ 2592000)
        uint16 minMembers;
        uint16 maxMembers;
        PayoutMethod payoutMethod;
        uint8 approvalThresholdPercent; // 1..100, share of members that must approve
        bool openMembership; // anyone may join until the group is locked or full
    }

    struct Group {
        uint256 id;
        string name;
        string description;
        address admin;
        uint256 contributionAmount;
        uint64 frequencySeconds;
        uint16 minMembers;
        uint16 maxMembers;
        uint16 memberCount;
        PayoutMethod payoutMethod;
        uint8 approvalThresholdPercent;
        bool openMembership;
        bool membershipLocked; // rotating groups lock on first contribution
        bool closed;
        uint32 currentCycle;
        uint64 createdAt;
        uint64 startedAt; // first contribution timestamp, 0 if none yet
        uint256 balance;
        uint256 totalContributed;
        uint256 totalPaidOut;
    }

    struct Proposal {
        uint256 id;
        uint256 groupId;
        address proposer;
        address recipient;
        uint256 amount;
        string description;
        uint64 createdAt;
        uint64 deadline;
        uint16 approvalsRequired; // snapshot at creation
        uint16 approvals;
        uint16 rejections;
        bool executed;
        bool isRotation;
        uint32 cycle; // only meaningful when isRotation
    }

    // ───────────────────────────── Storage ─────────────────────────────

    uint256 public constant MAX_MEMBERS_LIMIT = 100;
    uint64 public constant MAX_PROPOSAL_DURATION = 90 days;

    IERC20 public immutable token;

    uint256 public groupCount;
    uint256 public proposalCount;

    mapping(uint256 => Group) private _groups;
    mapping(uint256 => address[]) private _members;
    mapping(uint256 => mapping(address => bool)) private _isMember;
    mapping(uint256 => mapping(address => uint256)) private _contributed;
    mapping(uint256 => mapping(uint32 => mapping(address => bool))) private _cycleContributed;
    mapping(uint256 => mapping(uint32 => uint16)) private _cycleContributorCount;

    mapping(uint256 => Proposal) private _proposals;
    mapping(uint256 => uint256[]) private _groupProposalIds;
    mapping(uint256 => mapping(address => bool)) private _hasVoted;

    // ───────────────────────────── Events ─────────────────────────────

    event GroupCreated(
        uint256 indexed groupId,
        address indexed admin,
        string name,
        uint256 contributionAmount,
        PayoutMethod payoutMethod,
        uint8 approvalThresholdPercent
    );
    event MemberAdded(uint256 indexed groupId, address indexed member, address indexed addedBy);
    event MembershipOpenChanged(uint256 indexed groupId, bool open);
    event Contributed(uint256 indexed groupId, address indexed member, uint256 amount, uint32 cycle);
    event PayoutProposed(
        uint256 indexed groupId,
        uint256 indexed proposalId,
        address indexed proposer,
        address recipient,
        uint256 amount,
        uint64 deadline,
        uint16 approvalsRequired,
        bool isRotation
    );
    event ProposalVoted(uint256 indexed groupId, uint256 indexed proposalId, address indexed voter, bool approve);
    event PayoutExecuted(
        uint256 indexed groupId, uint256 indexed proposalId, address indexed recipient, address executedBy, uint256 amount
    );
    event CycleAdvanced(uint256 indexed groupId, uint32 newCycle);
    event GroupClosed(uint256 indexed groupId, address indexed closedBy);

    // ───────────────────────────── Errors ─────────────────────────────

    error InvalidParams();
    error GroupNotFound();
    error ProposalNotFound();
    error GroupIsClosed();
    error NotMember();
    error NotAdmin();
    error AlreadyMember();
    error GroupFull();
    error MembershipLocked();
    error MembershipNotOpen();
    error GroupNotActive(); // fewer than minMembers
    error AlreadyContributedThisCycle();
    error NoContributionYet();
    error WrongPayoutMethod();
    error RecipientNotMember();
    error AmountExceedsBalance();
    error InvalidDeadline();
    error CycleNotFullyFunded();
    error AlreadyVoted();
    error VotingClosed();
    error AlreadyExecuted();
    error ApprovalThresholdNotMet();
    error StaleRotationProposal();
    error BalanceNotEmpty();

    // ───────────────────────────── Modifiers ─────────────────────────────

    modifier groupExists(uint256 groupId) {
        if (groupId == 0 || groupId > groupCount) revert GroupNotFound();
        _;
    }

    modifier onlyMember(uint256 groupId) {
        if (!_isMember[groupId][msg.sender]) revert NotMember();
        _;
    }

    modifier onlyGroupAdmin(uint256 groupId) {
        if (_groups[groupId].admin != msg.sender) revert NotAdmin();
        _;
    }

    modifier notClosed(uint256 groupId) {
        if (_groups[groupId].closed) revert GroupIsClosed();
        _;
    }

    constructor(address token_) {
        if (token_ == address(0)) revert InvalidParams();
        token = IERC20(token_);
    }

    // ───────────────────────────── Group & membership ─────────────────────────────

    function createGroup(CreateParams calldata p) external returns (uint256 groupId) {
        uint256 nameLen = bytes(p.name).length;
        if (
            nameLen == 0 || nameLen > 64 || bytes(p.description).length > 280 || p.contributionAmount == 0
                || p.minMembers < 2 || p.maxMembers < p.minMembers || p.maxMembers > MAX_MEMBERS_LIMIT
                || p.approvalThresholdPercent == 0 || p.approvalThresholdPercent > 100
        ) revert InvalidParams();

        groupId = ++groupCount;
        Group storage g = _groups[groupId];
        g.id = groupId;
        g.name = p.name;
        g.description = p.description;
        g.admin = msg.sender;
        g.contributionAmount = p.contributionAmount;
        g.frequencySeconds = p.frequencySeconds;
        g.minMembers = p.minMembers;
        g.maxMembers = p.maxMembers;
        g.payoutMethod = p.payoutMethod;
        g.approvalThresholdPercent = p.approvalThresholdPercent;
        g.openMembership = p.openMembership;
        g.createdAt = uint64(block.timestamp);

        emit GroupCreated(groupId, msg.sender, p.name, p.contributionAmount, p.payoutMethod, p.approvalThresholdPercent);
        _addMember(groupId, msg.sender);
    }

    /// @notice Admin registers a member by wallet address.
    function addMember(uint256 groupId, address member) external groupExists(groupId) onlyGroupAdmin(groupId) {
        if (member == address(0)) revert InvalidParams();
        _addMember(groupId, member);
    }

    /// @notice Join a group whose membership is open.
    function joinGroup(uint256 groupId) external groupExists(groupId) {
        if (!_groups[groupId].openMembership) revert MembershipNotOpen();
        _addMember(groupId, msg.sender);
    }

    function setOpenMembership(uint256 groupId, bool open)
        external
        groupExists(groupId)
        onlyGroupAdmin(groupId)
        notClosed(groupId)
    {
        _groups[groupId].openMembership = open;
        emit MembershipOpenChanged(groupId, open);
    }

    function _addMember(uint256 groupId, address member) private {
        Group storage g = _groups[groupId];
        if (g.closed) revert GroupIsClosed();
        if (g.membershipLocked) revert MembershipLocked();
        if (_isMember[groupId][member]) revert AlreadyMember();
        if (g.memberCount >= g.maxMembers) revert GroupFull();

        _isMember[groupId][member] = true;
        _members[groupId].push(member);
        g.memberCount += 1;
        emit MemberAdded(groupId, member, msg.sender);
    }

    /// @notice Close a group. Only possible once its balance is zero, so the admin can
    ///         never strand or seize funds. Pay out the remainder through a normal proposal first.
    function closeGroup(uint256 groupId) external groupExists(groupId) onlyGroupAdmin(groupId) notClosed(groupId) {
        if (_groups[groupId].balance != 0) revert BalanceNotEmpty();
        _groups[groupId].closed = true;
        emit GroupClosed(groupId, msg.sender);
    }

    // ───────────────────────────── Contributions ─────────────────────────────

    /// @notice Contribute exactly the group's contributionAmount. Caller must have approved
    ///         this contract for at least that amount on the token.
    function contribute(uint256 groupId)
        external
        nonReentrant
        groupExists(groupId)
        onlyMember(groupId)
        notClosed(groupId)
    {
        Group storage g = _groups[groupId];
        if (g.memberCount < g.minMembers) revert GroupNotActive();

        uint32 cycle = g.currentCycle;
        if (g.payoutMethod == PayoutMethod.Rotating) {
            if (_cycleContributed[groupId][cycle][msg.sender]) revert AlreadyContributedThisCycle();
            _cycleContributed[groupId][cycle][msg.sender] = true;
            _cycleContributorCount[groupId][cycle] += 1;
            g.membershipLocked = true; // rotation order and payout size are fixed from here
        }
        if (g.startedAt == 0) g.startedAt = uint64(block.timestamp);

        uint256 amount = g.contributionAmount;
        _contributed[groupId][msg.sender] += amount;
        g.balance += amount;
        g.totalContributed += amount;

        token.safeTransferFrom(msg.sender, address(this), amount);
        emit Contributed(groupId, msg.sender, amount, cycle);
    }

    // ───────────────────────────── Proposals ─────────────────────────────

    /// @notice Propose a custom payout (Proposal-method groups). Proposer must have contributed.
    function proposePayout(
        uint256 groupId,
        address recipient,
        uint256 amount,
        string calldata description,
        uint64 deadline
    ) external groupExists(groupId) onlyMember(groupId) notClosed(groupId) returns (uint256) {
        Group storage g = _groups[groupId];
        if (g.payoutMethod != PayoutMethod.Proposal) revert WrongPayoutMethod();
        if (_contributed[groupId][msg.sender] == 0) revert NoContributionYet();
        if (!_isMember[groupId][recipient]) revert RecipientNotMember();
        if (amount == 0 || bytes(description).length > 200) revert InvalidParams();
        if (amount > g.balance) revert AmountExceedsBalance();
        return _createProposal(g, recipient, amount, description, deadline, false, 0);
    }

    /// @notice Propose this cycle's rotating payout. Recipient and amount are dictated by the contract:
    ///         recipient = members[cycle % memberCount], amount = contribution * memberCount.
    ///         Requires every member to have contributed for the current cycle.
    function proposeRotationPayout(uint256 groupId, uint64 deadline)
        external
        groupExists(groupId)
        onlyMember(groupId)
        notClosed(groupId)
        returns (uint256)
    {
        Group storage g = _groups[groupId];
        if (g.payoutMethod != PayoutMethod.Rotating) revert WrongPayoutMethod();
        uint32 cycle = g.currentCycle;
        if (_cycleContributorCount[groupId][cycle] != g.memberCount) revert CycleNotFullyFunded();

        address recipient = _members[groupId][cycle % g.memberCount];
        uint256 amount = g.contributionAmount * g.memberCount;
        return _createProposal(g, recipient, amount, "Rotating payout", deadline, true, cycle);
    }

    function _createProposal(
        Group storage g,
        address recipient,
        uint256 amount,
        string memory description,
        uint64 deadline,
        bool isRotation,
        uint32 cycle
    ) private returns (uint256 proposalId) {
        if (deadline <= block.timestamp || deadline > block.timestamp + MAX_PROPOSAL_DURATION) {
            revert InvalidDeadline();
        }

        // ceil(memberCount * threshold / 100), at least 1
        uint256 required = (uint256(g.memberCount) * g.approvalThresholdPercent + 99) / 100;
        if (required == 0) required = 1;

        proposalId = ++proposalCount;
        Proposal storage p = _proposals[proposalId];
        p.id = proposalId;
        p.groupId = g.id;
        p.proposer = msg.sender;
        p.recipient = recipient;
        p.amount = amount;
        p.description = description;
        p.createdAt = uint64(block.timestamp);
        p.deadline = deadline;
        p.approvalsRequired = uint16(required);
        p.isRotation = isRotation;
        p.cycle = cycle;
        _groupProposalIds[g.id].push(proposalId);

        emit PayoutProposed(g.id, proposalId, msg.sender, recipient, amount, deadline, uint16(required), isRotation);
    }

    /// @notice Approve or reject a proposal. One vote per member, no changes.
    function vote(uint256 proposalId, bool approve) external {
        Proposal storage p = _proposals[proposalId];
        if (p.id == 0) revert ProposalNotFound();
        uint256 groupId = p.groupId;
        if (!_isMember[groupId][msg.sender]) revert NotMember();
        if (_groups[groupId].closed) revert GroupIsClosed();
        if (p.executed) revert AlreadyExecuted();
        if (block.timestamp > p.deadline) revert VotingClosed();
        if (_hasVoted[proposalId][msg.sender]) revert AlreadyVoted();

        _hasVoted[proposalId][msg.sender] = true;
        if (approve) p.approvals += 1;
        else p.rejections += 1;
        emit ProposalVoted(groupId, proposalId, msg.sender, approve);
    }

    /// @notice Execute an approved proposal. Any member may call; the contract enforces everything.
    function executePayout(uint256 proposalId) external nonReentrant {
        Proposal storage p = _proposals[proposalId];
        if (p.id == 0) revert ProposalNotFound();
        uint256 groupId = p.groupId;
        Group storage g = _groups[groupId];
        if (!_isMember[groupId][msg.sender]) revert NotMember();
        if (g.closed) revert GroupIsClosed();
        if (p.executed) revert AlreadyExecuted();
        if (block.timestamp > p.deadline) revert VotingClosed();
        if (p.approvals < p.approvalsRequired) revert ApprovalThresholdNotMet();
        if (p.isRotation) {
            if (p.cycle != g.currentCycle) revert StaleRotationProposal();
            if (_cycleContributorCount[groupId][p.cycle] != g.memberCount) revert CycleNotFullyFunded();
        }
        if (p.amount > g.balance) revert AmountExceedsBalance();

        // effects
        p.executed = true;
        g.balance -= p.amount;
        g.totalPaidOut += p.amount;
        if (p.isRotation) {
            g.currentCycle += 1;
            emit CycleAdvanced(groupId, g.currentCycle);
        }

        // interaction
        token.safeTransfer(p.recipient, p.amount);
        emit PayoutExecuted(groupId, proposalId, p.recipient, msg.sender, p.amount);
    }

    // ───────────────────────────── Views ─────────────────────────────

    function getGroup(uint256 groupId) external view groupExists(groupId) returns (Group memory) {
        return _groups[groupId];
    }

    function getMembers(uint256 groupId) external view groupExists(groupId) returns (address[] memory) {
        return _members[groupId];
    }

    function isMember(uint256 groupId, address account) external view returns (bool) {
        return _isMember[groupId][account];
    }

    function contributionOf(uint256 groupId, address account) external view returns (uint256) {
        return _contributed[groupId][account];
    }

    function hasContributedThisCycle(uint256 groupId, address account) external view returns (bool) {
        return _cycleContributed[groupId][_groups[groupId].currentCycle][account];
    }

    function cycleContributorCount(uint256 groupId, uint32 cycle) external view returns (uint16) {
        return _cycleContributorCount[groupId][cycle];
    }

    /// @return recipient of the current rotation cycle (address(0) if not a rotating group or no members)
    function currentRecipient(uint256 groupId) external view groupExists(groupId) returns (address) {
        Group storage g = _groups[groupId];
        if (g.payoutMethod != PayoutMethod.Rotating || g.memberCount == 0) return address(0);
        return _members[groupId][g.currentCycle % g.memberCount];
    }

    function getProposal(uint256 proposalId) external view returns (Proposal memory) {
        if (proposalId == 0 || proposalId > proposalCount) revert ProposalNotFound();
        return _proposals[proposalId];
    }

    function getGroupProposalIds(uint256 groupId) external view groupExists(groupId) returns (uint256[] memory) {
        return _groupProposalIds[groupId];
    }

    function hasVoted(uint256 proposalId, address account) external view returns (bool) {
        return _hasVoted[proposalId][account];
    }

    function isExecutable(uint256 proposalId) external view returns (bool) {
        Proposal storage p = _proposals[proposalId];
        if (p.id == 0 || p.executed || block.timestamp > p.deadline || p.approvals < p.approvalsRequired) return false;
        Group storage g = _groups[p.groupId];
        if (g.closed || p.amount > g.balance) return false;
        if (p.isRotation && (p.cycle != g.currentCycle || _cycleContributorCount[p.groupId][p.cycle] != g.memberCount)) {
            return false;
        }
        return true;
    }
}
