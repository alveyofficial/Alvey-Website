import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { DataStore } from "@/lib/data-store";
import { firebase } from "@/integrations/firebase/client";
import { Button } from "@/components/ui/button";
import { EmptyState, LoadingSpinner } from "@/components/portal-shared";

export const Route = createFileRoute("/_authenticated/notifications")({
  component: AccountNotifications,
});

function AccountNotifications() {
  const [userId, setUserId] = useState("");
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    firebase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id ?? "";
      setUserId(uid);
      if (uid) setNotifications(await DataStore.getNotifications(uid));
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner />;
  return <div className="space-y-6">
    <div className="flex items-center justify-between gap-4"><div><h1 className="text-2xl font-bold">Notifications</h1><p className="text-sm text-muted-foreground">Your account updates and reminders.</p></div><Button variant="outline" size="sm" onClick={async () => { await DataStore.markAllNotificationsRead(userId); setNotifications((items) => items.map((item) => ({ ...item, is_read: true }))); }}><CheckCheck className="mr-2 h-4 w-4" />Mark all read</Button></div>
    {notifications.length === 0 ? <EmptyState icon={Bell} title="No notifications" description="You're all caught up." /> : <div className="space-y-2">{notifications.map((item) => <button key={item.id} className="w-full rounded-xl border p-4 text-left hover:bg-muted" onClick={async () => { await DataStore.markNotificationRead(item.id); setNotifications((items) => items.map((current) => current.id === item.id ? { ...current, is_read: true } : current)); }}><p className="font-medium">{item.title}</p><p className="mt-1 text-sm text-muted-foreground">{item.body}</p></button>)}</div>}
  </div>;
}
