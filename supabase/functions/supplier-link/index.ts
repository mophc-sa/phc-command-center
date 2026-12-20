// supplier-link: the page a supplier opens from an emailed link. No JWT (verify_jwt = false in
// config.toml): the token + code in the link are the credential. See ../_shared/supplier-link.ts.
import { serviceClient } from "../_shared/supabase.ts";
import { corsHeadersFor } from "../_shared/cors.ts";
import { handleSupplierLink } from "../_shared/supplier-link.ts";

Deno.serve((req) => handleSupplierLink(req, serviceClient() as never, corsHeadersFor(req)));
