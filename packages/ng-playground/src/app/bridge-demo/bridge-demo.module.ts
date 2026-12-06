import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';

import { BridgeDemoPageComponent } from './bridge-demo-page/bridge-demo-page.component';
import { AkitaPanelComponent } from './akita-panel/akita-panel.component';
import { SignalsPanelComponent } from './signals-panel/signals-panel.component';
import { StateViewerComponent } from './state-viewer/state-viewer.component';

const routes: Routes = [
  {
    path: '',
    component: BridgeDemoPageComponent,
  },
];

@NgModule({
  imports: [CommonModule, RouterModule.forChild(routes)],
  declarations: [
    BridgeDemoPageComponent,
    AkitaPanelComponent,
    SignalsPanelComponent,
    StateViewerComponent,
  ],
})
export class BridgeDemoModule {}
