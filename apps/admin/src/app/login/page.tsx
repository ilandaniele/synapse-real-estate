"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoginInput, type AuthProviders, type SessionUser } from "@synapse/contracts";
import { GoogleSignInButton } from "@synapse/ui";
import { api, errorMessage, ApiRequestError } from "@/lib/api";
import { keys } from "@/lib/queries";
import { AuthPage } from "@/components/AuthCard";
import { Button, TextField } from "@/components/ui";

function loginErrorMessage(error: Error | null, unauthorizedText: string): string | null {
  if (!error) return null;
  return error instanceof ApiRequestError && error.status === 401 ? unauthorizedText : errorMessage(error);
}

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const [googleUnavailable, setGoogleUnavailable] = useState(false);

  const signedIn = (user: SessionUser) => {
    queryClient.setQueryData(keys.me, user);
    router.replace("/");
  };
  const login = useMutation({
    mutationFn: (input: { email: string; password: string }) => api<SessionUser>("/auth/login", { method: "POST", body: input }),
    onSuccess: signedIn,
  });
  const googleLogin = useMutation({
    mutationFn: (credential: string) => api<SessionUser>("/auth/google", { method: "POST", body: { credential } }),
    onSuccess: signedIn,
  });
  const providers = useQuery({ queryKey: ["auth-providers"], queryFn: () => api<AuthProviders>("/auth/providers"), staleTime: Infinity });
  const googleClientId = providers.data?.google?.clientId;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const parsed = LoginInput.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      setLocalError("Introduce un email válido y una contraseña de al menos 8 caracteres.");
      return;
    }
    googleLogin.reset();
    login.mutate(parsed.data);
  };

  const message =
    localError ??
    loginErrorMessage(login.error, "Email o contraseña incorrectos.") ??
    loginErrorMessage(googleLogin.error, "Esa cuenta de Google no tiene acceso. Pedí una invitación a un administrador.") ??
    (googleUnavailable ? "No se pudo cargar el acceso con Google. Entrá con tu email y contraseña." : null);

  return (
    <AuthPage>
      <form onSubmit={onSubmit} noValidate className="w-full max-w-sm rounded-lg border border-line bg-syn-base p-6 shadow-sm" aria-labelledby="login-title">
        <h1 id="login-title" className="mb-1 text-xl font-semibold">
          Portal para usuarios
        </h1>
        <p className="mb-4 text-sm text-ink-muted">Accede con tu cuenta de la inmobiliaria.</p>
        <div className="flex flex-col gap-3">
          <TextField label="Email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} testId="login-email" />
          <TextField label="Contraseña" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} testId="login-password" />
          {message ? (
            <p role="alert" data-testid="login-error" className="rounded-md border border-danger/40 bg-danger/10 p-2 text-sm text-danger">
              {message}
            </p>
          ) : null}
          <Button type="submit" variant="primary" disabled={login.isPending || googleLogin.isPending} data-testid="login-submit">
            {login.isPending ? "Entrando…" : "Entrar"}
          </Button>
          {googleClientId ? (
            <>
              <p className="text-center text-xs text-ink-muted">o</p>
              <GoogleSignInButton
                clientId={googleClientId}
                onCredential={(credential) => {
                  setLocalError(null);
                  login.reset();
                  googleLogin.mutate(credential);
                }}
                onError={() => setGoogleUnavailable(true)}
                pending={googleLogin.isPending || googleLogin.isSuccess}
              />
            </>
          ) : null}
          <Link href="/forgot-password" className="text-sm text-syn-ice hover:underline" data-testid="login-forgot">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>
      </form>
    </AuthPage>
  );
}
