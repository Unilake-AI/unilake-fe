import { redirect } from 'next/navigation'

export default function ManagerFilesRedirectPage() {
  redirect('/manager/supervision?tab=ingestion')
}
