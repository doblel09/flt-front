import { OrdersView } from "@/components/orders/OrdersView";

// Órdenes (014): el servidor muestra a cada rol solo las órdenes de su área (025: el vendedor ve las de tienda).
export default function OrdersPage() {
  return <OrdersView />;
}
