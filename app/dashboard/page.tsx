"use client";
import { CallerDashboard } from "@/components/dashboards/caller";
import { ManagerDashboard } from "@/components/dashboards/manager";
import { useStore } from "@/components/shell";

const VIEWS = { caller: CallerDashboard, manager: ManagerDashboard, admin: ManagerDashboard };
export default function Dashboard() {
  const View = VIEWS[useStore().me.role];
  return <View />;
}
