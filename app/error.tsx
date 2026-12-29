'use client';

import { Mark } from '@brand/Logo';
import { Button } from '@/components/ui';

export default function ErrorPage() {
  return (
    <div className="splash">
      <div role="alert">
        <Mark />
        <p>Kutilmagan xatolik yuz berdi. Savatingiz saqlangan.</p>
        <Button onClick={() => location.reload()}>Qayta ochish</Button>
      </div>
    </div>
  );
}
