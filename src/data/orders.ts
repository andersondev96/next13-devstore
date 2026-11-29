export interface OrderItem {
  quantity: number;
  price: number;
  product: {
    name: string;
    image: string;
    slug: string;
  };
}

export interface Order {
  id: string;
  date: string;
  status: "Entregue" | "Em transporte" | "Processando";
  total: number;
  items: OrderItem[];
}

const demoOrders: Order[] = [
  {
    id: "LM-2048",
    date: "2026-06-18",
    status: "Entregue",
    total: 749,
    items: [
      {
        price: 499,
        quantity: 1,
        product: {
          name: "Moletom While Alive",
          image: "/moletom_lumen_while_alive.png",
          slug: "while-alive",
        },
      },
      {
        price: 125,
        quantity: 2,
        product: {
          name: "Camiseta Build the Future",
          image: "/camiseta_lumen_build_the_future.png",
          slug: "camiseta-build-the-future",
        },
      },
    ],
  },
  {
    id: "LM-1987",
    date: "2026-05-02",
    status: "Em transporte",
    total: 319,
    items: [
      {
        price: 319,
        quantity: 1,
        product: {
          name: "Think • Build • Deploy",
          image: "/think_build_deploy.png",
          slug: "think-build-deploy",
        },
      },
    ],
  },
  {
    id: "LM-1903",
    date: "2026-03-27",
    status: "Processando",
    total: 458,
    items: [
      {
        price: 289,
        quantity: 1,
        product: {
          name: "Camiseta Night Mode",
          image: "/camiseta_lumen_night_mode.png",
          slug: "camiseta-night-mode",
        },
      },
      {
        price: 169,
        quantity: 1,
        product: {
          name: "Boné Trucker",
          image: "/bone-trucker.png",
          slug: "bone-trucker",
        },
      },
    ],
  },
];

export async function getOrdersByUserId(userId: string) {
  if (!userId) {
    return [];
  }

  return demoOrders;
}
