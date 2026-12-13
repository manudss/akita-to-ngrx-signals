import { Inject, NgModule } from '@angular/core';
import { ModuleManager } from './module-manager.service';
import { FEATURE_EFFECT_INSTANCES } from './tokens';

@NgModule()
export class EffectsFeatureModule {
  constructor(private moduleManager: ModuleManager, @Inject(FEATURE_EFFECT_INSTANCES) featureEffects: any[][]) {
    featureEffects.forEach((group) => group.forEach((effect) => this.moduleManager.subscribeToEffects(effect)));
  }
}
