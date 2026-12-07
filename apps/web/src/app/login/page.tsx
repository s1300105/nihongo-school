import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <main className="mx-auto max-w-sm px-6 py-24">
      <h1 className="text-2xl font-bold">Sign in</h1>
      <p className="mt-2 text-sm text-stone-600">We will email you a sign-in link. No password needed.</p>
      {error ? <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">Sign-in failed. Please try again.</p> : null}
      <LoginForm next={next?.startsWith("/") ? next : "/home"} />
    </main>
  );
}
