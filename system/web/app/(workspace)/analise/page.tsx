"use client";

import { api, useSession } from "../../components/session";
import { Workspace } from "../../components/workspace";

export default function AnalysisPage() {
  const { session } = useSession();
  if (!session || !api) return null;
  return <Workspace key={session.user.id} api={api} token={session.access_token} />;
}
