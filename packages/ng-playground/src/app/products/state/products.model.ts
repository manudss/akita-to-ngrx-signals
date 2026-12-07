import { ID } from '@akita-to-ngrx-signals/core';

export type Product = {
  id: ID;
  title: string;
  description: string;
  price: number;
};
