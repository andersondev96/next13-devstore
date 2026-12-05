export interface Product {
  id: number;
  title: string;
  slug: string;
  price: number;
  image: string;
  description: string;
  featured: boolean;
  discontinued?: boolean;
  rating?: {
    rate: number;
    count: number;
  };
  stock: number;
  sizes?: string[];
  category: string;
}
