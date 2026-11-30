import { useEffect, useState } from "react";
import { listCategories } from "../api/categorias";
import { listStorageLocations } from "../api/locais";
import type { Categoria } from "../api/tipos/categoria";
import type { LocalArmazenamento } from "../api/tipos/local";

/**
 * Busca as categorias e os locais de armazenamento de um restaurante para
 * montar os selects dos formulários (cadastro de alimento, edição de lote).
 *
 * @param token       token de login
 * @param restaurante id do restaurante; só o superusuário informa (usuário comum usa undefined)
 * @param ativo       false = não chama a API (ex.: superusuário ainda sem restaurante escolhido)
 */
export function useCadastrosDoRestaurante(token: string, restaurante: number | undefined, ativo = true) {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [locais, setLocais] = useState<LocalArmazenamento[]>([]);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!ativo) {
      setCategorias([]);
      setLocais([]);
      setErro("");
      return;
    }
    // "vivo" vira false se o restaurante mudar antes da resposta, para não mostrar a lista antiga.
    let vivo = true;
    setCarregando(true);
    setErro("");
    Promise.all([listCategories(token, restaurante), listStorageLocations(token, restaurante)])
      .then(([novasCategorias, novosLocais]) => {
        if (!vivo) return;
        setCategorias(novasCategorias);
        setLocais(novosLocais);
      })
      .catch((caught: unknown) => {
        if (vivo) setErro(caught instanceof Error ? caught.message : "Não foi possível carregar categorias e locais.");
      })
      .finally(() => {
        if (vivo) setCarregando(false);
      });
    return () => { vivo = false; };
  }, [token, restaurante, ativo]);

  return { categorias, locais, carregando, erro };
}
