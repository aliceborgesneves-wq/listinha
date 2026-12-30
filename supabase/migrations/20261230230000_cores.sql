-- Oito cores pastéis novas para as listinhas, além das quatro de sempre. Só aumenta a lista: nada muda nas que existem.
alter table public.listinhas drop constraint listinhas_color_check,
  add constraint listinhas_color_check check (color in ('coral','sun','mint','sky','rosa','laranja','pessego','pistache','verdinho','ceu','lilas','cinza'));
