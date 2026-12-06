const STEPS = [
  { title: "Create a link", body: "Generate a single invite link from your dashboard." },
  { title: "Share it", body: "Send it to the person whose inbox you want connected." },
  { title: "They sign in with Google", body: "One screen signs them in and grants Gmail access — no password, no account to create." },
  { title: "You're connected", body: "The inbox appears on your dashboard. Read messages and reply without leaving it." },
];

export default function HowItWorks() {
  return (
    <section className="mx-auto max-w-4xl px-5 pb-20 sm:px-8">
      <div className="grid gap-4 sm:grid-cols-2">
        {STEPS.map((step, i) => (
          <div key={step.title} className="status-card px-5 py-4">
            <p className="label-mono">step {i + 1}</p>
            <p className="mt-1.5 font-display text-base font-bold tracking-[-0.01em] text-foreground">{step.title}</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">{step.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
