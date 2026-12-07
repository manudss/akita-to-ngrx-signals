import { InjectionToken, Type } from '@angular/core';

export const _ROOT_EFFECTS = new InjectionToken<Type<any>[]>('akita-to-ngrx-signals Internal Root Effects');
export const ROOT_EFFECT_INSTANCES = new InjectionToken<Type<any>[]>('akita-to-ngrx-signals Root Effects');
export const _FEATURE_EFFECTS = new InjectionToken<Type<any>[]>('akita-to-ngrx-signals Internal Feature Effects');
export const FEATURE_EFFECT_INSTANCES = new InjectionToken<Type<any>[]>('akita-to-ngrx-signals Feature Effects');
