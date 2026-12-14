import { redirect } from 'next/navigation'

export default function ManagerCatalogRedirectPage() {
  redirect('/manager/supervision?tab=quality')
}
