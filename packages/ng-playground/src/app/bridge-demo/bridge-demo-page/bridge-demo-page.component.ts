import { Component, OnInit } from '@angular/core';
import { BridgeDemoService } from '../state/bridge-demo.service';

@Component({
  selector: 'app-bridge-demo-page',
  templateUrl: './bridge-demo-page.component.html',
  styleUrls: ['./bridge-demo-page.component.css'],
  standalone: false,
})
export class BridgeDemoPageComponent implements OnInit {
  constructor(private service: BridgeDemoService) {}

  ngOnInit() {
    // Seed initial data via Akita
    this.service.seedProjects();
  }
}
