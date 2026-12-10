import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import React from 'react';

export default function Home() {
  return (
    <Layout title="Akita on NgRx Signals" description="Akita Store and Query APIs for Angular">
      <main className="container margin-vert--xl">
        <h1>Akita on NgRx Signals</h1>
        <p>Keep your Akita stores, queries and RxJS selectors, or read the same state with Angular Signals.</p>
        <p>The NgRx SignalStore owns the state. There is no second Akita copy to keep in sync.</p>
        <p><Link to="/docs/installation">Install from source</Link> · <Link to="/docs/signal-store">See how it works</Link></p>
      </main>
    </Layout>
  );
}
