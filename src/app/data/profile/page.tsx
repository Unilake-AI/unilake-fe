import { redirect } from 'next/navigation'

export default function Page() {
  redirect('/profile?role=DATA_ADMIN')
}
