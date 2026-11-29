"use client";

import { History } from "../../components/history";
import { api, useSession } from "../../components/session";

export default function HistoryPage() {
  const { session } = useSession();
  if (!session || !api) return null;
  return <History key={session.user.id} api={api} token={session.access_token} />;
}
