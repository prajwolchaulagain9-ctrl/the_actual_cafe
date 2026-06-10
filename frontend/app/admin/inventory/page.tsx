'use client';
export default function InventoryPage() {
  return (
    <div className="p-4 md:p-8 flex flex-col gap-6 w-full max-w-7xl mx-auto pb-20">
      <h1 className="text-2xl font-bold text-ink">Inventory Management</h1>
      <div className="bg-white rounded-2xl border border-border shadow-sm overflow-hidden overflow-x-auto">
        <table className="w-full text-left min-w-[600px]">
          <thead className="bg-paper border-b border-border text-sm text-ink-soft">
            <tr>
              <th className="p-4 font-semibold">Item Name</th>
              <th className="p-4 font-semibold">Category</th>
              <th className="p-4 font-semibold">Stock Level</th>
              <th className="p-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="text-sm">
            {[
              { name: 'Coffee Beans (Arabica)', cat: 'Raw Material', stock: '12 kg', status: 'Good' },
              { name: 'Milk', cat: 'Dairy', stock: '2 L', status: 'Low' },
              { name: 'Sugar', cat: 'Pantry', stock: '5 kg', status: 'Good' },
              { name: 'To-Go Cups', cat: 'Packaging', stock: '450 pcs', status: 'Good' },
            ].map((item, i) => (
              <tr key={i} className="border-b border-border last:border-0 hover:bg-paper-dark transition-colors">
                <td className="p-4 font-semibold text-ink">{item.name}</td>
                <td className="p-4 text-ink-soft">{item.cat}</td>
                <td className="p-4 text-ink font-medium">{item.stock}</td>
                <td className="p-4">
                  <span className={`px-2.5 py-1 rounded-md text-xs font-bold ${item.status === 'Low' ? 'bg-crimson-light text-crimson' : 'bg-forest-light text-forest'}`}>
                    {item.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
