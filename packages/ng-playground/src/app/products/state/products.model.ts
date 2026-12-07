import { ID } from 'akita-to-ngrx-signals';

export type Product = {
  id: ID;
  title: string;
  description: string;
  price: number;
};
