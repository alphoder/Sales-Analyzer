"use client";
import { CompanyDashboard } from "@/components/dashboards/admin";
import { CallerDashboard } from "@/components/dashboards/caller";
import { ManagerDashboard } from "@/components/dashboards/manager";
import { useStore } from "@/components/shell";

const VIEWS = { caller: CallerDashboard, manager: ManagerDashboard, admin: CompanyDashboard };
export default function Dashboard() {
  const View = VIEWS[useStore().me.role];
  return <View />;
}
