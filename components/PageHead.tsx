import type { ReactNode } from "react";

/** Pink masthead shared by inner pages. */
export default function PageHead({ kicker, title, children }: { kicker: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="on-rose rounded-b-[2.5rem] bg-rose px-5 pb-14 pt-36 text-white md:rounded-b-[4rem] md:px-10 md:pb-20 md:pt-44">
      <div className="mx-auto max-w-[1420px]">
        <p className="label">{kicker}</p>
        <h1 className="display mt-4 text-[clamp(3.4rem,10vw,9.5rem)]">{title}</h1>
        {children && <div className="mt-8 max-w-xl text-lg">{children}</div>}
      </div>
    </header>
  );
}
