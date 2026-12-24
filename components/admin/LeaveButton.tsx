'use client';

import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { api } from '@/lib/client/api';
import { useShop } from '@/lib/client/store';
import { confirmDialog } from '@/lib/client/tg';
import { Button } from '../ui';

/** Ish oynasidan chiqish: xabarlar kelmaydi, qayta kirish faqat kod bilan. */
export function LeaveButton() {
  const [busy, setBusy] = useState(false);
  async function leave() {
    if (!(await confirmDialog('Ish oynasidan chiqasizmi? Buyurtma xabarlari sizga kelmaydi. Qayta kirish uchun kod kerak boʻladi.'))) return;
    setBusy(true);
    const { setTab, load, fail } = useShop.getState();
    try {
      await api.post('/logout');
      setTab('menu');
      await load();
    } catch (e) {
      fail(e);
      setBusy(false);
    }
  }
  return (
    <Button kind="soft" icon={<LogOut size={18} />} onClick={leave} busy={busy}>
      Oynadan chiqish
    </Button>
  );
}
