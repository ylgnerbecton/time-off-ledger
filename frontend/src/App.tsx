import EventAvailableIcon from "@mui/icons-material/EventAvailable";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { BalancesPanel } from "./features/balances/BalancesPanel";
import { RequestsPanel } from "./features/requests/RequestsPanel";

type TActiveTab = "requests" | "balances";

export default function App() {
  const [activeTab, setActiveTab] = useState<TActiveTab>("requests");

  return (
    <Box sx={{ minHeight: "100%", bgcolor: "background.default", pb: 6 }}>
      <AppBar position="static" color="primary" elevation={0}>
        <Toolbar>
          <EventAvailableIcon sx={{ mr: 1.5 }} />
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            Time-Off Ledger
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.85 }}>
            ExampleHR balance integrity and HCM sync
          </Typography>
        </Toolbar>
      </AppBar>
      <Container maxWidth="lg" sx={{ pt: 3 }}>
        <Tabs
          value={activeTab}
          onChange={(_event, value: TActiveTab) => setActiveTab(value)}
          sx={{ mb: 2 }}
        >
          <Tab value="requests" label="Time-off requests" />
          <Tab value="balances" label="Balances" />
        </Tabs>
        {activeTab === "requests" ? <RequestsPanel /> : <BalancesPanel />}
      </Container>
    </Box>
  );
}
