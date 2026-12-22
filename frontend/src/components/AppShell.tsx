import { Outlet, ScrollRestoration } from "react-router";
import { ToastProvider } from "./Toast";

/** Wraps every screen: messages, and scroll positions restored when going back. */
export function AppShell() {
  return (
    <ToastProvider>
      <Outlet />
      <ScrollRestoration />
    </ToastProvider>
  );
}
