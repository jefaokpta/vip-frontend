/**
 * @author Jefferson Alves Reis (jefaokpta)
 * @email jefaokpta@hotmail.com
 */

import { Injectable, signal } from '@angular/core';
import { Cdr } from '@/pabx/types/cdr';

@Injectable({ providedIn: 'root' })
export class ReportStateService {
    readonly dateRange = signal<Date[]>([]);
    readonly statusFilter = signal<string | null>(null);
    /** Código do centro de custo; '' = chamadas sem centro de custo; null = todos. */
    readonly costCenterFilter = signal<string | null>(null);
    readonly searchText = signal<string>('');

    private readonly _cdrs = signal<Cdr[]>([]);
    private readonly _loaded = signal<boolean>(false);
    readonly cdrs = this._cdrs.asReadonly();
    readonly loaded = this._loaded.asReadonly();

    setCdrs(cdrs: Cdr[]): void {
        this._cdrs.set(cdrs);
        this._loaded.set(true);
    }

    reset(): void {
        this._cdrs.set([]);
        this._loaded.set(false);
        this.dateRange.set([]);
        this.statusFilter.set(null);
        this.costCenterFilter.set(null);
        this.searchText.set('');
    }
}
