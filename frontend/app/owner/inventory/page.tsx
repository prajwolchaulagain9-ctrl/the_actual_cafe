'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { listInventory, type InventoryItem } from '@/lib/services/inventoryService';

function amount(value: number | string): number {
  return Number(value || 0);
}

export default function OwnerInventoryPage() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listInventory()
      .then(setItems)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 w-full max-w-7xl mx-auto pb-20">
      <div>
        <h1 className="text-2xl font-bold text-ink">Cafe Inventory</h1>
        <p className="text-sm text-ink-soft mt-1">Stock levels for your assigned cafe.</p>
      </div>

      <div className="bg-white rounded-lg border border-border shadow-card overflow-hidden overflow-x-auto">
        <table className="w-full text-left min-w-[680px]">
          <thead className="bg-paper border-b border-border text-sm text-ink-soft">
            <tr>
              <th className="p-4 font-semibold">Item Name</th>
              <th className="p-4 font-semibold">Stock Level</th>
              <th className="p-4 font-semibold">Min Threshold</th>
              <th className="p-4 font-semibold">Unit Cost</th>
              <th className="p-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {loading ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-ink-soft">
                  <Loader2 size={18} className="animate-spin inline mr-2" /> Loading inventory...
                </td>
              </tr>
            ) : items.length ? items.map((item) => {
              const isLow = amount(item.current_stock) <= amount(item.min_threshold);
              return (
                <tr key={item.id} className="border-b border-border last:border-0 hover:bg-paper-dark transition-colors">
                  <td className="p-4 font-semibold text-ink">{item.name}</td>
                  <td className="p-4 text-ink font-medium">{amount(item.current_stock).toLocaleString()} {item.unit}</td>
                  <td className="p-4 text-ink-soft">{amount(item.min_threshold).toLocaleString()} {item.unit}</td>
                  <td className="p-4 text-ink-soft">Rs {amount(item.cost_per_unit).toLocaleString()}</td>
                  <td className="p-4">
                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${isLow ? 'bg-crimson-light text-crimson' : 'bg-forest-light text-forest'}`}>
                      {isLow ? 'Low' : 'Good'}
                    </span>
                  </td>
                </tr>
              );
            }) : (
              <tr>
                <td colSpan={5} className="p-8 text-center text-ink-soft">No inventory rows have been added yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
