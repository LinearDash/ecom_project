// Parameterized SQL shared by the server and database integration tests.
// The database connection stays on the server; never import db.js into a Client Component.
export function createStore(query) {
  return {
    query,
    products: () =>
      query(
        "select * from public.products where active order by created_at,id",
      ),
    async product(id) {
      return (
        await query("select * from public.products where id=$1 and active", [
          id,
        ])
      )[0];
    },
    async account(tokenHash) {
      return (
        await query(
          "select id,email,role from public.users where id=public.session_user_id($1)",
          [tokenHash],
        )
      )[0];
    },
    async orders(tokenHash, ownOnly = false) {
      const rows = await query(
        `select o.*, coalesce((select jsonb_agg(i order by i.id) from public.order_items i where i.order_id=o.id),'[]'::jsonb) as order_items
        from public.visible_orders($1) o where (not $2::boolean or o.user_id=public.session_user_id($1)) order by o.created_at desc`,
        [tokenHash, ownOnly],
      );
      return rows.map((o) => ({ ...o, total: Number(o.total) }));
    },
    async placeOrder(tokenHash, items, name, requestId, ship) {
      return (
        await query(
          "select public.place_order($1,$2::jsonb,$3,$4::uuid,$5,$6,$7,$8) as id",
          [
            tokenHash,
            JSON.stringify(items),
            name,
            requestId,
            ship.phone,
            ship.address,
            ship.city,
            ship.notes,
          ],
        )
      )[0].id;
    },
    // Reviewer names are masked: only the first two letters of the email are exposed.
    reviews: (productId) =>
      query(
        `select r.id,r.rating,r.comment,r.created_at,left(split_part(u.email,'@',1),2) as author
        from public.reviews r join public.users u on u.id=r.user_id
        where r.product_id=$1::uuid order by r.created_at desc limit 50`,
        [productId],
      ),
    // One review per customer per product; resubmitting edits it.
    async saveReview(tokenHash, productId, rating, comment) {
      const rows = await query(
        `insert into public.reviews(product_id,user_id,rating,comment)
        select p.id,public.session_user_id($1),$3,$4 from public.products p
        where p.id=$2::uuid and p.active and public.session_user_id($1) is not null
        on conflict(product_id,user_id) do update set rating=excluded.rating,comment=excluded.comment,created_at=now()
        returning id`,
        [tokenHash, productId, rating, comment],
      );
      if (!rows.length)
        throw new Error("Sign in to review an available product.");
    },
    // Called only after eSewa's signature and status API have been verified server-side.
    async markPaid(id, ref) {
      await query(
        "update public.orders set payment_status='paid',payment_method='esewa',payment_reference=$2 where id=$1::uuid and status='pending'",
        [id, ref],
      );
    },
    async setStatus(tokenHash, id, status) {
      await query("select public.set_order_status($1,$2::uuid,$3)", [
        tokenHash,
        id,
        status,
      ]);
    },
    async saveProduct(tokenHash, p, id) {
      const values = [
        tokenHash,
        p.name,
        p.description,
        p.category,
        p.price,
        p.stock,
        p.image_url,
      ];
      const rows = id
        ? await query(
            `update public.products set name=$2,description=$3,category=$4,price=$5,stock=$6,image_url=$7
        where id=$8::uuid and active and public.is_admin($1) returning id`,
            [...values, id],
          )
        : await query(
            `insert into public.products(name,description,category,price,stock,image_url)
        select $2,$3,$4,$5,$6,$7 where public.is_admin($1) returning id`,
            values,
          );
      if (!rows.length)
        throw new Error("Product unavailable or admin access required.");
      return rows[0];
    },
    async archiveProduct(tokenHash, id) {
      const rows = await query(
        "update public.products set active=false where id=$2::uuid and public.is_admin($1) returning id",
        [tokenHash, id],
      );
      if (!rows.length)
        throw new Error("Product unavailable or admin access required.");
    },
  };
}
