import { redirect } from 'next/navigation';

/** 本人情報ページへ案内し、セッションの確認は遷移先に委ねる。 */
export default function HomePage() {
  redirect('/account');
}
