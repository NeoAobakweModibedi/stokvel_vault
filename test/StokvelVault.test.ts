import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture, time } from "@nomicfoundation/hardhat-network-helpers";

const AMOUNT = ethers.parseEther("500");
const DAY = 24 * 60 * 60;

const PROPOSAL = 0;
const ROTATING = 1;

function params(overrides: Record<string, unknown> = {}) {
  return {
    name: "Ubuntu Savers",
    description: "Monthly savings circle",
    contributionAmount: AMOUNT,
    frequencySeconds: 30 * DAY,
    minMembers: 3,
    maxMembers: 5,
    payoutMethod: PROPOSAL,
    approvalThresholdPercent: 60,
    openMembership: false,
    ...overrides,
  };
}

async function deployFixture() {
  const [admin, m1, m2, m3, outsider, other] = await ethers.getSigners();
  const token = await ethers.deployContract("DemoToken", [admin.address]);
  const vault = await ethers.deployContract("StokvelVault", [await token.getAddress()]);
  const vaultAddr = await vault.getAddress();
  for (const s of [admin, m1, m2, m3, outsider]) {
    await token.mint(s.address, ethers.parseEther("10000"));
    await token.connect(s).approve(vaultAddr, ethers.MaxUint256);
  }
  return { token, vault, admin, m1, m2, m3, outsider, other };
}

/** Group of 4 (admin + m1..m3), 60% threshold => 3 approvals required. */
async function groupFixture() {
  const f = await deployFixture();
  await f.vault.connect(f.admin).createGroup(params());
  for (const m of [f.m1, f.m2, f.m3]) await f.vault.connect(f.admin).addMember(1, m.address);
  return f;
}

async function rotatingFixture() {
  const f = await deployFixture();
  await f.vault.connect(f.admin).createGroup(params({ payoutMethod: ROTATING, maxMembers: 4, minMembers: 4 }));
  for (const m of [f.m1, f.m2, f.m3]) await f.vault.connect(f.admin).addMember(1, m.address);
  return f;
}

async function deadline(secs = 7 * DAY) {
  return (await time.latest()) + secs;
}

describe("StokvelVault", () => {
  describe("group creation", () => {
    it("creates a group, records rules on-chain and makes the creator admin + first member", async () => {
      const { vault, admin } = await loadFixture(deployFixture);
      await expect(vault.connect(admin).createGroup(params()))
        .to.emit(vault, "GroupCreated")
        .withArgs(1, admin.address, "Ubuntu Savers", AMOUNT, PROPOSAL, 60);
      const g = await vault.getGroup(1);
      expect(g.admin).to.equal(admin.address);
      expect(g.contributionAmount).to.equal(AMOUNT);
      expect(g.minMembers).to.equal(3);
      expect(g.maxMembers).to.equal(5);
      expect(g.approvalThresholdPercent).to.equal(60);
      expect(g.memberCount).to.equal(1);
      expect(await vault.isMember(1, admin.address)).to.equal(true);
      expect(await vault.groupCount()).to.equal(1);
    });

    it("rejects invalid parameters", async () => {
      const { vault, admin } = await loadFixture(deployFixture);
      const bad = [
        { name: "" },
        { contributionAmount: 0 },
        { minMembers: 1 },
        { minMembers: 6, maxMembers: 5 },
        { maxMembers: 101 },
        { approvalThresholdPercent: 0 },
        { approvalThresholdPercent: 101 },
      ];
      for (const b of bad) {
        await expect(vault.connect(admin).createGroup(params(b))).to.be.revertedWithCustomError(vault, "InvalidParams");
      }
    });
  });

  describe("membership", () => {
    it("lets the admin register members and emits events", async () => {
      const { vault, admin, m1 } = await loadFixture(deployFixture);
      await vault.connect(admin).createGroup(params());
      await expect(vault.connect(admin).addMember(1, m1.address))
        .to.emit(vault, "MemberAdded")
        .withArgs(1, m1.address, admin.address);
      expect(await vault.getMembers(1)).to.deep.equal([admin.address, m1.address]);
    });

    it("rejects duplicate members", async () => {
      const { vault, admin, m1 } = await loadFixture(deployFixture);
      await vault.connect(admin).createGroup(params());
      await vault.connect(admin).addMember(1, m1.address);
      await expect(vault.connect(admin).addMember(1, m1.address)).to.be.revertedWithCustomError(vault, "AlreadyMember");
      await expect(vault.connect(admin).addMember(1, admin.address)).to.be.revertedWithCustomError(vault, "AlreadyMember");
    });

    it("only the admin can register members", async () => {
      const { vault, admin, m1, outsider } = await loadFixture(deployFixture);
      await vault.connect(admin).createGroup(params());
      await expect(vault.connect(m1).addMember(1, outsider.address)).to.be.revertedWithCustomError(vault, "NotAdmin");
      await expect(vault.connect(outsider).setOpenMembership(1, true)).to.be.revertedWithCustomError(vault, "NotAdmin");
    });

    it("enforces maxMembers", async () => {
      const { vault, admin, m1, outsider } = await loadFixture(deployFixture);
      await vault.connect(admin).createGroup(params({ minMembers: 2, maxMembers: 2 }));
      await vault.connect(admin).addMember(1, m1.address);
      await expect(vault.connect(admin).addMember(1, outsider.address)).to.be.revertedWithCustomError(vault, "GroupFull");
    });

    it("lets people join only when membership is open", async () => {
      const { vault, admin, outsider } = await loadFixture(deployFixture);
      await vault.connect(admin).createGroup(params());
      await expect(vault.connect(outsider).joinGroup(1)).to.be.revertedWithCustomError(vault, "MembershipNotOpen");
      await vault.connect(admin).setOpenMembership(1, true);
      await expect(vault.connect(outsider).joinGroup(1)).to.emit(vault, "MemberAdded");
      expect(await vault.isMember(1, outsider.address)).to.equal(true);
    });
  });

  describe("contributions", () => {
    it("records individual contributions and updates group balance", async () => {
      const { vault, token, admin, m1 } = await loadFixture(groupFixture);
      await expect(vault.connect(m1).contribute(1)).to.emit(vault, "Contributed").withArgs(1, m1.address, AMOUNT, 0);
      await vault.connect(m1).contribute(1);
      await vault.connect(admin).contribute(1);
      expect(await vault.contributionOf(1, m1.address)).to.equal(AMOUNT * 2n);
      expect(await vault.contributionOf(1, admin.address)).to.equal(AMOUNT);
      const g = await vault.getGroup(1);
      expect(g.balance).to.equal(AMOUNT * 3n);
      expect(g.totalContributed).to.equal(AMOUNT * 3n);
      expect(await token.balanceOf(await vault.getAddress())).to.equal(AMOUNT * 3n);
    });

    it("rejects contributions from non-members", async () => {
      const { vault, outsider } = await loadFixture(groupFixture);
      await expect(vault.connect(outsider).contribute(1)).to.be.revertedWithCustomError(vault, "NotMember");
    });

    it("rejects contributions until the minimum member count is reached", async () => {
      const { vault, admin } = await loadFixture(deployFixture);
      await vault.connect(admin).createGroup(params());
      await expect(vault.connect(admin).contribute(1)).to.be.revertedWithCustomError(vault, "GroupNotActive");
    });

    it("fails without token allowance", async () => {
      const { vault, token, admin, m1 } = await loadFixture(groupFixture);
      await token.connect(m1).approve(await vault.getAddress(), 0);
      await expect(vault.connect(m1).contribute(1)).to.be.reverted;
    });

    it("rejects unknown groups", async () => {
      const { vault, admin } = await loadFixture(groupFixture);
      await expect(vault.connect(admin).contribute(99)).to.be.revertedWithCustomError(vault, "GroupNotFound");
    });
  });

  describe("payout proposals and approvals", () => {
    async function funded() {
      const f = await loadFixture(groupFixture);
      for (const s of [f.admin, f.m1, f.m2, f.m3]) await f.vault.connect(s).contribute(1);
      return f; // balance = 2000
    }

    it("creates a proposal visible to members with a snapshot of required approvals", async () => {
      const { vault, m1, m2 } = await funded();
      const dl = await deadline();
      await expect(vault.connect(m1).proposePayout(1, m2.address, AMOUNT, "Funeral support", dl))
        .to.emit(vault, "PayoutProposed")
        .withArgs(1, 1, m1.address, m2.address, AMOUNT, dl, 3, false);
      const p = await vault.getProposal(1);
      expect(p.approvalsRequired).to.equal(3); // ceil(4 * 60%)
      expect(p.recipient).to.equal(m2.address);
      expect(p.executed).to.equal(false);
      expect(await vault.getGroupProposalIds(1)).to.deep.equal([1n]);
    });

    it("rejects proposals from non-members and members who never contributed", async () => {
      const f = await loadFixture(groupFixture);
      await f.vault.connect(f.admin).contribute(1);
      const dl = await deadline();
      await expect(f.vault.connect(f.outsider).proposePayout(1, f.m1.address, 1n, "x", dl)).to.be.revertedWithCustomError(f.vault, "NotMember");
      await expect(f.vault.connect(f.m1).proposePayout(1, f.m1.address, 1n, "x", dl)).to.be.revertedWithCustomError(f.vault, "NoContributionYet");
    });

    it("rejects non-member recipients, bad deadlines and zero amounts", async () => {
      const { vault, admin, outsider, m1 } = await funded();
      const dl = await deadline();
      await expect(vault.connect(admin).proposePayout(1, outsider.address, AMOUNT, "x", dl)).to.be.revertedWithCustomError(vault, "RecipientNotMember");
      await expect(vault.connect(admin).proposePayout(1, m1.address, AMOUNT, "x", (await time.latest()) - 1)).to.be.revertedWithCustomError(vault, "InvalidDeadline");
      await expect(vault.connect(admin).proposePayout(1, m1.address, AMOUNT, "x", (await time.latest()) + 91 * DAY)).to.be.revertedWithCustomError(vault, "InvalidDeadline");
      await expect(vault.connect(admin).proposePayout(1, m1.address, 0, "x", dl)).to.be.revertedWithCustomError(vault, "InvalidParams");
    });

    it("enforces group balance: a proposal cannot exceed available funds", async () => {
      const { vault, admin, m1 } = await funded();
      await expect(
        vault.connect(admin).proposePayout(1, m1.address, AMOUNT * 4n + 1n, "too much", await deadline())
      ).to.be.revertedWithCustomError(vault, "AmountExceedsBalance");
    });

    it("counts approvals and rejections, and blocks duplicate votes", async () => {
      const { vault, admin, m1, m2 } = await funded();
      await vault.connect(admin).proposePayout(1, m2.address, AMOUNT, "x", await deadline());
      await expect(vault.connect(m1).vote(1, true)).to.emit(vault, "ProposalVoted").withArgs(1, 1, m1.address, true);
      await expect(vault.connect(m1).vote(1, true)).to.be.revertedWithCustomError(vault, "AlreadyVoted");
      await expect(vault.connect(m1).vote(1, false)).to.be.revertedWithCustomError(vault, "AlreadyVoted");
      await vault.connect(m2).vote(1, false);
      const p = await vault.getProposal(1);
      expect(p.approvals).to.equal(1);
      expect(p.rejections).to.equal(1);
      expect(await vault.hasVoted(1, m1.address)).to.equal(true);
    });

    it("rejects votes from non-members and after the deadline", async () => {
      const { vault, admin, m1, m2, outsider } = await funded();
      await vault.connect(admin).proposePayout(1, m2.address, AMOUNT, "x", await deadline(DAY));
      await expect(vault.connect(outsider).vote(1, true)).to.be.revertedWithCustomError(vault, "NotMember");
      await time.increase(2 * DAY);
      await expect(vault.connect(m1).vote(1, true)).to.be.revertedWithCustomError(vault, "VotingClosed");
    });
  });

  describe("payout execution", () => {
    async function proposed() {
      const f = await loadFixture(groupFixture);
      for (const s of [f.admin, f.m1, f.m2, f.m3]) await f.vault.connect(s).contribute(1);
      await f.vault.connect(f.m1).proposePayout(1, f.m2.address, AMOUNT * 2n, "School fees", await deadline());
      return f;
    }

    it("blocks execution before the approval threshold (2 of 3 required)", async () => {
      const { vault, admin, m1 } = await proposed();
      await vault.connect(admin).vote(1, true);
      await vault.connect(m1).vote(1, true);
      expect(await vault.isExecutable(1)).to.equal(false);
      await expect(vault.connect(admin).executePayout(1)).to.be.revertedWithCustomError(vault, "ApprovalThresholdNotMet");
    });

    it("executes once the threshold is met, transfers tokens and marks complete", async () => {
      const { vault, token, admin, m1, m2, m3 } = await proposed();
      for (const s of [admin, m1, m3]) await vault.connect(s).vote(1, true);
      expect(await vault.isExecutable(1)).to.equal(true);

      const before = await token.balanceOf(m2.address);
      await expect(vault.connect(m3).executePayout(1))
        .to.emit(vault, "PayoutExecuted")
        .withArgs(1, 1, m2.address, m3.address, AMOUNT * 2n);
      expect((await token.balanceOf(m2.address)) - before).to.equal(AMOUNT * 2n);

      const g = await vault.getGroup(1);
      expect(g.balance).to.equal(AMOUNT * 2n);
      expect(g.totalPaidOut).to.equal(AMOUNT * 2n);
      expect((await vault.getProposal(1)).executed).to.equal(true);
      expect(await token.balanceOf(await vault.getAddress())).to.equal(AMOUNT * 2n);
    });

    it("prevents double execution and further votes", async () => {
      const { vault, admin, m1, m3 } = await proposed();
      for (const s of [admin, m1, m3]) await vault.connect(s).vote(1, true);
      await vault.connect(admin).executePayout(1);
      await expect(vault.connect(admin).executePayout(1)).to.be.revertedWithCustomError(vault, "AlreadyExecuted");
      await expect(vault.connect(m1).vote(1, true)).to.be.revertedWithCustomError(vault, "AlreadyExecuted");
    });

    it("the admin cannot bypass approvals; non-members cannot execute", async () => {
      const { vault, admin, outsider } = await proposed();
      await expect(vault.connect(admin).executePayout(1)).to.be.revertedWithCustomError(vault, "ApprovalThresholdNotMet");
      await expect(vault.connect(outsider).executePayout(1)).to.be.revertedWithCustomError(vault, "NotMember");
    });

    it("cannot execute after the deadline", async () => {
      const { vault, admin, m1, m3 } = await proposed();
      for (const s of [admin, m1, m3]) await vault.connect(s).vote(1, true);
      await time.increase(8 * DAY);
      await expect(vault.connect(admin).executePayout(1)).to.be.revertedWithCustomError(vault, "VotingClosed");
    });

    it("enforces the balance at execution time when two proposals compete for the same funds", async () => {
      const { vault, admin, m1, m3 } = await proposed(); // proposal 1 = 1000 of 2000
      await vault.connect(m1).proposePayout(1, m3.address, AMOUNT * 3n, "Second ask", await deadline());
      for (const s of [admin, m1, m3]) {
        await vault.connect(s).vote(1, true);
        await vault.connect(s).vote(2, true);
      }
      await vault.connect(admin).executePayout(1); // leaves 1000
      await expect(vault.connect(admin).executePayout(2)).to.be.revertedWithCustomError(vault, "AmountExceedsBalance");
    });
  });

  describe("group closure", () => {
    it("only the admin can close, and only when the balance is zero", async () => {
      const { vault, admin, m1 } = await loadFixture(groupFixture);
      await vault.connect(admin).contribute(1);
      await expect(vault.connect(admin).closeGroup(1)).to.be.revertedWithCustomError(vault, "BalanceNotEmpty");
      await expect(vault.connect(m1).closeGroup(1)).to.be.revertedWithCustomError(vault, "NotAdmin");
    });

    it("closes an empty group and blocks further activity", async () => {
      const { vault, admin } = await loadFixture(groupFixture);
      await expect(vault.connect(admin).closeGroup(1)).to.emit(vault, "GroupClosed");
      await expect(vault.connect(admin).contribute(1)).to.be.revertedWithCustomError(vault, "GroupIsClosed");
    });

    it("exposes no admin withdrawal path (funds only leave via executePayout)", async () => {
      const { vault } = await loadFixture(groupFixture);
      const names = vault.interface.fragments.filter((f) => f.type === "function").map((f) => (f as any).name as string);
      expect(names.filter((n) => /withdraw|sweep|rescue|emergency|drain/i.test(n))).to.deep.equal([]);
    });
  });

  describe("rotating payouts", () => {
    async function allContribute(f: Awaited<ReturnType<typeof rotatingFixture>>) {
      for (const s of [f.admin, f.m1, f.m2, f.m3]) await f.vault.connect(s).contribute(1);
    }

    it("locks membership on first contribution and prevents double contribution per cycle", async () => {
      const f = await loadFixture(rotatingFixture);
      await f.vault.connect(f.admin).contribute(1);
      await expect(f.vault.connect(f.admin).contribute(1)).to.be.revertedWithCustomError(f.vault, "AlreadyContributedThisCycle");
      await expect(f.vault.connect(f.admin).addMember(1, f.outsider.address)).to.be.reverted; // locked or full
      expect((await f.vault.getGroup(1)).membershipLocked).to.equal(true);
    });

    it("cannot propose the cycle payout until every member has contributed", async () => {
      const f = await loadFixture(rotatingFixture);
      await f.vault.connect(f.admin).contribute(1);
      await expect(f.vault.connect(f.admin).proposeRotationPayout(1, await deadline())).to.be.revertedWithCustomError(f.vault, "CycleNotFullyFunded");
    });

    it("rejects the custom-proposal path in a rotating group (and vice versa)", async () => {
      const f = await loadFixture(rotatingFixture);
      await f.vault.connect(f.admin).contribute(1);
      await expect(f.vault.connect(f.admin).proposePayout(1, f.m1.address, 1n, "x", await deadline())).to.be.revertedWithCustomError(f.vault, "WrongPayoutMethod");
      const g = await loadFixture(groupFixture);
      await expect(g.vault.connect(g.admin).proposeRotationPayout(1, await deadline())).to.be.revertedWithCustomError(g.vault, "WrongPayoutMethod");
    });

    it("pays members in join order, one per cycle, advancing the cycle on execution", async () => {
      const f = await loadFixture(rotatingFixture);
      const { vault, token, admin, m1, m2, m3 } = f;
      const order = [admin, m1, m2, m3];
      const pot = AMOUNT * 4n;

      for (let cycle = 0; cycle < 4; cycle++) {
        expect(await vault.currentRecipient(1)).to.equal(order[cycle].address);
        await allContribute(f);
        expect(await vault.cycleContributorCount(1, cycle)).to.equal(4);

        await vault.connect(admin).proposeRotationPayout(1, await deadline());
        const pid = await vault.proposalCount();
        const p = await vault.getProposal(pid);
        expect(p.recipient).to.equal(order[cycle].address);
        expect(p.amount).to.equal(pot);
        expect(p.isRotation).to.equal(true);

        // 60% of 4 members => 3 approvals required
        for (const s of [admin, m1, m2]) await vault.connect(s).vote(pid, true);
        const before = await token.balanceOf(order[cycle].address);
        await expect(vault.connect(m3).executePayout(pid)).to.emit(vault, "CycleAdvanced").withArgs(1, cycle + 1);
        expect((await token.balanceOf(order[cycle].address)) - before).to.equal(pot);
      }
      expect((await vault.getGroup(1)).currentCycle).to.equal(4);
      expect(await vault.currentRecipient(1)).to.equal(admin.address); // wraps around
      expect((await vault.getGroup(1)).balance).to.equal(0);
    });

    it("rejects stale rotation proposals once the cycle has moved on", async () => {
      const f = await loadFixture(rotatingFixture);
      await allContribute(f);
      await f.vault.connect(f.admin).proposeRotationPayout(1, await deadline()); // id 1
      await f.vault.connect(f.m1).proposeRotationPayout(1, await deadline()); // id 2 (duplicate for same cycle)
      for (const s of [f.admin, f.m1, f.m2]) {
        await f.vault.connect(s).vote(1, true);
        await f.vault.connect(s).vote(2, true);
      }
      await f.vault.connect(f.admin).executePayout(1);
      await expect(f.vault.connect(f.admin).executePayout(2)).to.be.revertedWithCustomError(f.vault, "StaleRotationProposal");
    });
  });
});

describe("DemoToken faucet", () => {
  it("mints once per cooldown", async () => {
    const [owner, user] = await ethers.getSigners();
    const token = await ethers.deployContract("DemoToken", [owner.address]);
    await token.connect(user).faucet();
    expect(await token.balanceOf(user.address)).to.equal(ethers.parseEther("5000"));
    await expect(token.connect(user).faucet()).to.be.revertedWithCustomError(token, "FaucetCooldown");
    await time.increase(3601);
    await token.connect(user).faucet();
    expect(await token.balanceOf(user.address)).to.equal(ethers.parseEther("10000"));
  });

  it("only the owner can mint directly", async () => {
    const [owner, user] = await ethers.getSigners();
    const token = await ethers.deployContract("DemoToken", [owner.address]);
    await expect(token.connect(user).mint(user.address, 1n)).to.be.revertedWithCustomError(token, "OwnableUnauthorizedAccount");
  });
});
