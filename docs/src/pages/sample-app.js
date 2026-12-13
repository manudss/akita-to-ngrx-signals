import Layout from '@theme/Layout';
import React from 'react';

export default function SampleApp() {
  return (
    <Layout title="Local examples" description="Run the playground and witness app from the fork">
      <main className="container margin-vert--xl">
        <h1>Local examples</h1>
        <p>From a checkout of the fork, run <code>yarn install --frozen-lockfile</code> first.</p>
        <ul>
          <li><code>yarn start</code> runs the playground with workspace source imports.</li>
          <li><code>yarn witness</code> builds and installs the four packed libraries in a separate Angular 22 app and runs browser checks against the production build. It needs Chrome (set <code>CHROME_PATH</code> to override the executable).</li>
        </ul>
      </main>
    </Layout>
  );
}
