# Plan de Migration : Proxy Akita → @ngrx/signals

## État actuel

Le travail a été commencé :
- **`Store`** : utilise déjà un `signalStore` interne (`_signalStore`) comme source de vérité pour l'état via `createSignalStores()`.
- **`EntityStore`** : étend `Store` et ajoute `withEntities()` + des méthodes entity via `withAdditionalSignalStoreConfig()`.
- **Résultats tests** : **247 passent / 180 échouent** (sur 429 total).

## Problèmes identifiés

| # | Problème | Impact |
|---|----------|--------|
| 1 | **Double source de vérité** : `_setState` met à jour le signal store MAIS `_select()` lit depuis `this.store` (BehaviorSubject) qui n'est pas toujours synchronisé | Tous les tests utilisant `select()` / Observable |
| 2 | **Import cassé** : `import { initialState } from '../__tests__/setup'` dans `store.ts` — import circulaire de test dans le code source | Compilation |
| 3 | **Import inutile** : `import { state } from '@angular/animations'` et `import { error } from 'ng-packagr/...'` | Bruit |
| 4 | **`_value()` dans EntityStore** retourne une structure hybride mais ne gère pas correctement `active` depuis le signal store | Tests active entity |
| 5 | **`update()` dans EntityStore** appelle `signalStore.updateEntities(ids, newStateOrFn)` mais cette méthode n'est jamais définie dans `withAdditionalSignalStoreConfig` | Crash sur update entity |
| 6 | **`destroy()` test HMR** échoue car le `__stores__` registry utilise le même nom "themes" et le 2ème store remplace le 1er | 1 test |
| 7 | **`console.log` de debug** laissés dans `entityStore.ts` | Pollution des tests |
| 8 | **`remove()` dans EntityStore** : appelle toujours `_setState` avec l'ancienne logique au lieu d'utiliser le signal store entities | Tests remove |
| 9 | **Synchronisation BehaviorSubject** : après chaque `patchState` sur le signal store, le BehaviorSubject n'est pas notifié → les `select()` ne réémettent pas | Tous les tests Observable |

## Architecture cible

```
┌─────────────────────────────────────────────┐
│              Akita Public API                │
│  Store / Query / EntityStore / QueryEntity   │
└────────────────────┬────────────────────────┘
                     │ délègue à
┌────────────────────▼────────────────────────┐
│          SignalStore interne (ngrx/signals)  │
│  - Source unique de vérité (WritableSignal)  │
│  - withState, withEntities, withMethods     │
└────────────────────┬────────────────────────┘
                     │ synchronise vers
┌────────────────────▼────────────────────────┐
│  BehaviorSubject (pour compatibilité RxJS)  │
│  - Alimenté par watchState/effect           │
│  - _select() lit depuis ce Subject          │
└─────────────────────────────────────────────┘
```

## Étapes d'implémentation (ordonnées par priorité)

### Phase 1 : Fixer le `Store` de base (priorité haute)

1. **Supprimer les imports cassés** (`initialState`, `state`, `error`) de `store.ts`
2. **Synchroniser le BehaviorSubject depuis le signal store** :  
   - Après chaque `patchState`/mise à jour du signal, émettre sur le BehaviorSubject  
   - OU remplacer `_select()` pour lire directement depuis le signal via une conversion signal→Observable
3. **Corriger `_setState()`** : s'assurer que le BehaviorSubject est mis à jour APRÈS le signal store
4. **Fixer `destroy()`** : vérifier que `this === __stores__[this.storeName]` fonctionne correctement

### Phase 2 : Fixer `EntityStore` (priorité haute)

5. **Ajouter `updateEntities` à la config du signal store** dans `withAdditionalSignalStoreConfig()`
6. **Supprimer le double-write** dans `update()` : soit passer par le signal store uniquement, soit propager depuis le signal vers le BehaviorSubject
7. **Corriger `_value()`** pour retourner une vue cohérente incluant `active`, `entities` (HashMap), `ids`, `loading`, `error` + les props custom
8. **Corriger `remove()`** : utiliser `signalStore.remove()`/`removeEntities()` et synchroniser
9. **Corriger `set()`** : supprimer les `console.log`, simplifier la logique
10. **Corriger `move()`** : gérer la réorganisation via le signal store

### Phase 3 : Fixer `Query` et `QueryEntity` (priorité moyenne)

11. **`Query._select()`** : assurer que les changements du signal store sont propagés
12. **`QueryEntity.selectAll()`** : vérifier que le pipe `map(() => this.getAll(options))` fonctionne bien quand les entities changent dans le signal store
13. **`QueryEntity.selectEntity()`** : même logique

### Phase 4 : Fonctionnalités avancées (priorité basse)

14. **Transactions** : `@transaction()` accumuler les changements et émettre en batch
15. **Plugins** : DirtyCheck, StateHistory, Paginator — s'assurer qu'ils lisent correctement depuis le nouveau proxy
16. **`upsertMany()`** : migrer la logique directe sur entities vers le signal store
17. **PersistState** : vérifier la serialization/deserialization
18. **Devtools** : adapter le hook de logging

### Phase 5 : Nettoyage et validation

19. Supprimer tous les `console.log` de debug
20. Faire passer les 429 tests
21. Valider que le `ng-playground` fonctionne
22. Support des classes (actuellement `xdescribe` — décider si on le supporte)

## Décisions techniques clés

| Décision | Choix recommandé | Raison |
|----------|-------------------|--------|
| Comment synchroniser signal→Observable ? | `watchState` avec callback qui fait `this.store.next(...)` | Pas besoin de `toObservable` qui nécessite un injection context |
| Garder le BehaviorSubject ? | Oui | L'API publique d'Akita est 100% basée sur Observable, supprimer le Subject casserait tout |
| Comment gérer les entities dans le signal store ? | `withEntities` de ngrx + conversion entityMap↔HashMap à chaque read | La structure interne de ngrx utilise `entityMap` + `ids`, compatible avec Akita |
| Faut-il conserver `_setState` ? | Oui, mais il doit passer par le signal store puis notifier le Subject | C'est l'API interne utilisée partout |

