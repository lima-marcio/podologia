import { useActionState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { Alert, Button, Field } from '../components/ui'

export default function Login() {
  const { login } = useAuth()
  const [error, submit, pending] = useActionState(async (_: string | null, form: FormData) => {
    try {
      await login(String(form.get('email')), String(form.get('password')))
      return null
    } catch (e) {
      return e instanceof Error ? e.message : 'Falha ao entrar.'
    }
  }, null)

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.15fr_1fr]">
      <section className="relative hidden overflow-hidden bg-brand-strong p-14 text-canvas lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -top-32 -left-24 size-[28rem] rounded-full border border-canvas/10" />
        <div className="absolute top-40 right-[-6rem] size-80 rounded-full bg-accent/20 blur-3xl" />
        <div className="absolute bottom-[-10rem] left-1/3 size-[26rem] rounded-full border border-accent/25" />
        <p className="relative text-xs font-bold tracking-[0.3em] text-accent-soft uppercase">Clínica de Podologia</p>
        <div className="relative max-w-lg">
          <h1 className="text-6xl leading-[1.02] font-light">
            Cuidado que começa <em className="font-medium text-accent-soft">pelos pés.</em>
          </h1>
          <p className="mt-6 max-w-md text-canvas/70">
            Agenda dos profissionais, prontuário de acompanhamentos, insumos e caixa da clínica em um só lugar.
          </p>
        </div>
        <p className="relative text-xs text-canvas/40">Atendimentos das 06:00 às 21:00 · intervalos de 30 minutos</p>
      </section>

      <section className="flex items-center justify-center px-6 py-16">
        <form action={submit} className="animate-rise w-full max-w-sm">
          <p className="mb-2 text-xs font-bold tracking-[0.2em] text-accent uppercase">Acesso</p>
          <h2 className="mb-8 text-4xl font-medium">Entrar</h2>
          <div className="space-y-4">
            <Field label="E-mail">
              <input name="email" type="email" required autoComplete="username" className="input" autoFocus />
            </Field>
            <Field label="Senha">
              <input name="password" type="password" required autoComplete="current-password" className="input" />
            </Field>
            {error && <Alert>{error}</Alert>}
            <Button type="submit" disabled={pending} className="w-full py-2.5">
              {pending ? 'Entrando…' : 'Entrar'}
            </Button>
          </div>
        </form>
      </section>
    </div>
  )
}
