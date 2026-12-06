import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_public/effat/tutors")({
  component: () => <Outlet />,
});
