import { Injector, ModuleWithProviders, NgModule, Type } from '@angular/core';
import { Actions } from './actions';
import { EffectsFeatureModule } from './effect-feature.module';
import { EffectsRootModule } from './effect-root.module';
import { ModuleManager } from './module-manager.service';
import { _FEATURE_EFFECTS, _ROOT_EFFECTS, FEATURE_EFFECT_INSTANCES, ROOT_EFFECT_INSTANCES } from './tokens';

export function createEffectInstances(injector: Injector, effectGroups: Type<any>[][], moduleManager: ModuleManager): any[] {
  const merged: Type<any>[] = [];
  for (const group of effectGroups) {
    merged.push(...group);
  }
  // an effect class is registered only once, even if a feature module is loaded twice
  return merged.reduce((acc: any[], effect) => {
    if (!moduleManager.has(effect)) {
      moduleManager.add(effect);
      acc.push(injector.get(effect));
    }
    return acc;
  }, []);
}

@NgModule({})
export class AkitaNgEffectsModule {
  static forRoot(rootEffects: Type<any>[] = []): ModuleWithProviders<EffectsRootModule> {
    return {
      ngModule: EffectsRootModule,
      providers: [
        ModuleManager,
        Actions,
        rootEffects,
        { provide: _ROOT_EFFECTS, useValue: [rootEffects] },
        { provide: ROOT_EFFECT_INSTANCES, useFactory: createEffectInstances, deps: [Injector, _ROOT_EFFECTS, ModuleManager] },
      ],
    };
  }

  static forFeature(featureEffects: Type<any>[] = []): ModuleWithProviders<EffectsFeatureModule> {
    return {
      ngModule: EffectsFeatureModule,
      providers: [
        featureEffects,
        { provide: _FEATURE_EFFECTS, useValue: featureEffects, multi: true },
        { provide: FEATURE_EFFECT_INSTANCES, multi: true, useFactory: createEffectInstances, deps: [Injector, _FEATURE_EFFECTS, ModuleManager] },
      ],
    };
  }
}
