import LoginForm from "@/components/login-form"

export const metadata = { title: "Anmelden" }

export default async function LoginPage({searchParams}: {searchParams: Promise<{access?:string}>}) {
  return <LoginForm accessRequired={(await searchParams).access==="required"} />
}
