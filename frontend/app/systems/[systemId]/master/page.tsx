import { redirect } from 'next/navigation';

// Preserve links saved before the owner workspace moved back to chat management.
export default async function LegacyOwnerPage({params}:{params:Promise<{systemId:string}>}) {
  const {systemId}=await params;
  redirect(`/dashboard/systems/${encodeURIComponent(systemId)}/manage#localities`);
}
