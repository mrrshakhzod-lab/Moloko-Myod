import { useShop } from '@/lib/client/store';
import { Logo } from '@brand/Logo';

/** Kafe peshlavhasi: logotip va filial nomi. */
export function Sign() {
  const branch = useShop((s) => s.data!.settings.branch);
  return (
    <header className="sign">
      <h1>
        <Logo />
        {branch && <span className="branch">{branch}</span>}
      </h1>
    </header>
  );
}
