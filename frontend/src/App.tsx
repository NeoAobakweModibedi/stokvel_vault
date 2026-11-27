import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import CreateGroup from "./pages/CreateGroup";
import Groups from "./pages/Groups";
import Contributions from "./pages/Contributions";
import Payouts from "./pages/Payouts";
import HistoryPage from "./pages/History";
import SettingsPage from "./pages/Settings";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="groups" element={<Groups />} />
        <Route path="groups/:id" element={<Groups />} />
        <Route path="create" element={<CreateGroup />} />
        <Route path="contributions" element={<Contributions />} />
        <Route path="payouts" element={<Payouts />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}
