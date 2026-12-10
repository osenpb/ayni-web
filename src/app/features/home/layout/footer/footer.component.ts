import { LucideAngularModule } from 'lucide-angular';
import { PROVEEDOR_ICONOS } from '../../../../shared/icons';
import { RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-footer',
  imports: [LucideAngularModule, RouterLink],
  providers: [PROVEEDOR_ICONOS],
  templateUrl: './footer.component.html',

})
export class FooterComponent { }
