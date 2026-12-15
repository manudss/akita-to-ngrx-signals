# Plan : Page Playground « Bridge Demo » — Akita ↔ Signal Store côte à côte

## Objectif

Créer une page dans `ng-playground` qui permet de :

1. **Manipuler** un même état via **Akita** (Store/Service) OU via **@ngrx/signals** (signalStore/patchState).
2. **Visualiser** ce même état lu depuis **Akita** (Query + Observable) ET depuis **@ngrx/signals** (signal getters).
3. Démontrer la **synchronisation bidirectionnelle** : une modification faite via Akita est visible côté signals, et inversement.
4. Couvrir à la fois un **store simple** (état scalaire/objet) et une **gestion d'entités** (EntityStore / withEntities).

---

## Domaine fonctionnel proposé

### Entité : `Project` (gestion de projets)

```typescript
interface Project {
  id: ID;
  name: string;
  status: 'active' | 'archived' | 'draft';
}
```

### État global (non-entité) : `DashboardState`

```typescript
interface DashboardState {
  title: string;
  filterStatus: 'all' | 'active' | 'archived' | 'draft';
  loading: boolean;
  lastUpdatedBy: 'akita' | 'signals' | null;
}
```

Cela permet de montrer les deux patterns : état simple + collection d'entités.

---

## Architecture des fichiers

```
packages/ng-playground/src/app/bridge-demo/
├── bridge-demo.module.ts              # Module lazy-loaded
├── bridge-demo-page/
│   ├── bridge-demo-page.component.ts  # Page conteneur
│   └── bridge-demo-page.component.html
├── akita-panel/
│   ├── akita-panel.component.ts       # Panel "modifier via Akita"
│   └── akita-panel.component.html
├── signals-panel/
│   ├── signals-panel.component.ts     # Panel "modifier via Signals"
│   └── signals-panel.component.html
├── state-viewer/
│   ├── state-viewer.component.ts      # Affichage côte à côte Akita vs Signals
│   └── state-viewer.component.html
└── state/
    ├── project.model.ts               # Interface Project + factory
    ├── dashboard.store.ts             # Akita Store (DashboardState)
    ├── dashboard.query.ts             # Akita Query
    ├── projects.store.ts              # Akita EntityStore<Project>
    ├── projects.query.ts              # Akita QueryEntity<Project>
    ├── bridge-demo.service.ts         # Service Akita (mutations via Akita)
    └── bridge-demo.signals-store.ts   # signalStore ngrx/signals (accès direct)
```

---

## Détail des composants

### 1. `BridgeDemoPageComponent` (conteneur)

Layout en 3 zones verticales :

```
┌─────────────────────────────────────────────────────────┐
│                    Dashboard Title                       │
│              (éditable via Akita ou Signals)             │
├──────────────────────┬──────────────────────────────────┤
│   AKITA PANEL        │     SIGNALS PANEL                │
│                      │                                  │
│ • Changer title      │ • Changer title                  │
│ • Changer filtre     │ • Changer filtre                 │
│ • Ajouter projet     │ • Ajouter projet                 │
│ • Supprimer projet   │ • Supprimer projet               │
│ • Modifier status    │ • Modifier status                │
│ • Tout archiver      │ • Tout archiver                  │
├──────────────────────┴──────────────────────────────────┤
│                  STATE VIEWER                            │
│                                                         │
│  ┌─── Lecture Akita ───┐  ┌─── Lecture Signals ───┐     │
│  │ title: "Mon board"  │  │ title: "Mon board"    │     │
│  │ filter: "all"       │  │ filter: "all"         │     │
│  │ lastUpdatedBy: ...  │  │ lastUpdatedBy: ...    │     │
│  │ projects: [...]     │  │ projects: [...]       │     │
│  │ count: 3            │  │ count: 3              │     │
│  └─────────────────────┘  └───────────────────────┘     │
│                                                         │
│  ✅ Synchronized  /  ⚠️ Out of sync                     │
└─────────────────────────────────────────────────────────┘
```

### 2. `AkitaPanelComponent`

- Utilise `BridgeDemoService` (qui injecte les Akita Stores).
- Actions disponibles :
  - `changeTitle(title: string)` → `dashboardStore.update({ title })`
  - `changeFilter(status)` → `dashboardStore.update({ filterStatus })`
  - `addProject(name: string)` → `projectsStore.add(createProject(name))`
  - `deleteProject(id: ID)` → `projectsStore.remove(id)`
  - `toggleProjectStatus(id, status)` → `projectsStore.update(id, { status })`
  - `archiveAll()` → `projectsStore.update(null, { status: 'archived' })`
- Chaque mutation met à jour `lastUpdatedBy: 'akita'`.

### 3. `SignalsPanelComponent`

- Utilise directement le `signalStore` (`BridgeDemoSignalsStore`).
- Mêmes actions que le panel Akita, mais via `patchState()` / entity updaters :
  - `changeTitle(title)` → `patchState(store, { title })`
  - `addProject(name)` → `patchState(store, addEntity(createProject(name)))`
  - `deleteProject(id)` → `patchState(store, removeEntity(id))`
  - `toggleProjectStatus(id, status)` → `patchState(store, updateEntity({ id, changes: { status } }))`
  - `archiveAll()` → `patchState(store, updateAllEntities({ status: 'archived' }))`
- Chaque mutation met à jour `lastUpdatedBy: 'signals'`.

### 4. `StateViewerComponent`

Affiche **deux colonnes** :

| Lecture Akita (Observable \| async) | Lecture Signals (signal()) |
|-------------------------------------|----------------------------|
| `dashboardQuery.select('title') \| async` | `store.title()` |
| `dashboardQuery.select('filterStatus') \| async` | `store.filterStatus()` |
| `projectsQuery.selectAll() \| async` | `store.entities()` |
| `projectsQuery.selectCount() \| async` | `store.entities().length` |
| `dashboardQuery.select('lastUpdatedBy') \| async` | `store.lastUpdatedBy()` |

- En bas, un indicateur de synchronisation compare les deux lectures.
- Affiche le JSON brut de chaque côté pour inspection.

---

## Détail de l'état partagé

### Option A : Store Akita comme source unique (recommandé pour la démo de migration)

Le **signal store** est le backing store interne d'Akita (déjà implémenté dans le proxy de migration). Les deux APIs lisent/écrivent vers la même source de vérité.

```
Akita Store ──(proxy)──> Signal Store interne
     ↕                        ↕
  Query (RxJS)         Signal getters
```

**Avantage** : démontre exactement le scénario de migration — un seul store, deux façons d'y accéder.

### Option B : Deux stores séparés synchronisés manuellement

Un Akita Store et un signalStore indépendants, synchronisés via un service qui écoute les changements des deux côtés.

**Avantage** : fonctionne même sans le proxy. Plus didactique.

### Recommandation

Implémenter **l'option A** (via le proxy déjà en place), avec un **fallback en commentaire** montrant l'option B si le proxy n'est pas encore fonctionnel.

---

## Définition du signalStore (ngrx/signals)

```typescript
// bridge-demo.signals-store.ts
import { signalStore, withState, withComputed, withMethods } from '@ngrx/signals';
import { withEntities, addEntity, removeEntity, updateEntity, updateAllEntities } from '@ngrx/signals/entities';
import { computed } from '@angular/core';
import { Project } from './project.model';

export const BridgeDemoSignalsStore = signalStore(
  { providedIn: 'root' },
  withState({
    title: 'Bridge Demo Dashboard',
    filterStatus: 'all' as 'all' | 'active' | 'archived' | 'draft',
    loading: false,
    lastUpdatedBy: null as 'akita' | 'signals' | null,
  }),
  withEntities<Project>(),
  withComputed(({ entities, filterStatus }) => ({
    filteredProjects: computed(() => {
      const filter = filterStatus();
      const all = entities();
      return filter === 'all' ? all : all.filter(p => p.status === filter);
    }),
    projectCount: computed(() => entities().length),
  })),
  withMethods((store) => ({
    changeTitle(title: string) {
      patchState(store, { title, lastUpdatedBy: 'signals' });
    },
    changeFilter(filterStatus: 'all' | 'active' | 'archived' | 'draft') {
      patchState(store, { filterStatus, lastUpdatedBy: 'signals' });
    },
    addProject(name: string) {
      patchState(store, addEntity(createProject(name)), { lastUpdatedBy: 'signals' });
    },
    deleteProject(id: string) {
      patchState(store, removeEntity(id), { lastUpdatedBy: 'signals' });
    },
    updateProjectStatus(id: string, status: Project['status']) {
      patchState(store, updateEntity({ id, changes: { status } }), { lastUpdatedBy: 'signals' });
    },
    archiveAll() {
      patchState(store, updateAllEntities({ status: 'archived' as const }), { lastUpdatedBy: 'signals' });
    },
  })),
);
```

---

## Opérations démontrées

| Opération | Type | Akita API | Signals API |
|-----------|------|-----------|-------------|
| Modifier le titre | State simple | `store.update({ title })` | `patchState(store, { title })` |
| Changer le filtre | State simple | `store.update({ filterStatus })` | `patchState(store, { filterStatus })` |
| Ajouter un projet | Entity add | `entityStore.add(project)` | `patchState(store, addEntity(project))` |
| Supprimer un projet | Entity remove | `entityStore.remove(id)` | `patchState(store, removeEntity(id))` |
| Modifier un projet | Entity update | `entityStore.update(id, changes)` | `patchState(store, updateEntity({id, changes}))` |
| Tout archiver | Entity update all | `entityStore.update(null, changes)` | `patchState(store, updateAllEntities(changes))` |
| Lire le titre | State select | `query.select('title')` | `store.title()` |
| Lire les projets | Entity select | `query.selectAll()` | `store.entities()` |
| Lire les projets filtrés | Computed | `query.selectAll({filterBy})` | `store.filteredProjects()` |
| Compter les projets | Computed | `query.selectCount()` | `store.projectCount()` |

---

## Intégration dans le Playground

### Routing

Ajouter dans `app-routing.module.ts` :

```typescript
{
  path: 'bridge-demo',
  loadChildren: () => import('./bridge-demo/bridge-demo.module').then(m => m.BridgeDemoModule),
},
```

### Navigation

Ajouter `'Bridge Demo'` dans le tableau `navItems` de `NavComponent` :

```typescript
navItems = ['Todos', 'Contacts', 'Stories', 'Movies', 'Widgets', 'Posts', 'Bridge Demo'];
```

Le `routerLink` se résout automatiquement via `item.toLowerCase()` → `bridge demo` — il faudra ajuster pour utiliser `bridge-demo` comme slug (soit modifier le template, soit utiliser un objet `{ label, path }`).

---

## Étapes d'implémentation

### Étape 1 — Modèle et State Akita
1. Créer `project.model.ts` (interface + factory `createProject`)
2. Créer `dashboard.store.ts` (Akita `Store<DashboardState>`)
3. Créer `dashboard.query.ts` (Akita `Query<DashboardState>`)
4. Créer `projects.store.ts` (Akita `EntityStore<ProjectsState>`)
5. Créer `projects.query.ts` (Akita `QueryEntity<ProjectsState>`)
6. Créer `bridge-demo.service.ts` (service Akita avec toutes les mutations)

### Étape 2 — Signal Store
7. Créer `bridge-demo.signals-store.ts` (signalStore avec withState + withEntities + withComputed + withMethods)

### Étape 3 — Composants
8. Créer `BridgeDemoPageComponent` (layout conteneur)
9. Créer `AkitaPanelComponent` (formulaires de mutation via Akita)
10. Créer `SignalsPanelComponent` (formulaires de mutation via Signals)
11. Créer `StateViewerComponent` (affichage côte à côte)

### Étape 4 — Module et Routing
12. Créer `BridgeDemoModule` (declarations + RouterModule.forChild)
13. Ajouter la route lazy-loaded dans `app-routing.module.ts`
14. Ajouter le lien dans la navigation (`NavComponent`)

### Étape 5 — Synchronisation et polish
15. Vérifier la synchronisation bidirectionnelle (si proxy actif)
16. Ajouter l'indicateur de sync dans le StateViewer
17. Ajouter des données de démonstration initiales (quelques projets pré-remplis)

---

## Points d'attention

- **Pas de standalone components** : le playground utilise des modules NgModule avec `standalone: false` — rester cohérent.
- **Navigation slug** : le `NavComponent` utilise `item.toLowerCase()` comme routerLink, ce qui donnerait `bridge demo` (avec espace). Il faudra soit renommer en `BridgeDemo` et transformer en kebab-case, soit utiliser un tableau d'objets `{ label, route }`.
- **Path aliases** : utiliser `@akita-to-ngrx-signals/core` pour Akita et `@ngrx/signals` / `@ngrx/signals/entities` pour les signals (configurés dans `tsconfig.base.json`).
- **Pas de HTTP** : les données sont locales (in-memory), pas besoin de service HTTP.
- **Style** : le playground utilise Materialize CSS — réutiliser les classes existantes (`card`, `btn`, `collection`, etc.).
