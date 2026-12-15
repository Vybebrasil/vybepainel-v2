// Módulo que ainda não foi refeito no v3: diz isso com clareza e leva ao sistema atual, onde ele continua funcionando.
import { motion } from 'motion/react';
import { acharRota } from '../casca/menu';
import { useRota } from '../casca/rota';
import { ANTERIOR } from '../casca/versao';
import { cascata, chega } from '../motor/movimento';
import './telas.css';

export default function EmMigracao() {
  const onde = acharRota(useRota());
  return (
    <section className="v3-migracao">
      <motion.div className="v3-migracao-cartao" variants={cascata()} initial="fora" animate="dentro">
        <motion.small variants={chega}>{onde ? 'Na versão anterior' : 'Endereço desconhecido'}</motion.small>
        <motion.h1 variants={chega}>{onde ? (onde.sub?.nome ?? onde.item.nome) : 'Esta tela não existe.'}</motion.h1>
        <motion.p variants={chega}>{onde ? `${onde.sub?.dica ?? onde.item.dica}. Esta tela ainda não foi refeita na versão nova e continua funcionando na anterior.` : 'Confira o endereço ou volte para o Hoje.'}</motion.p>
        <motion.a variants={chega} className="v3-botao" href={onde ? ANTERIOR : '#/hoje'}>{onde ? 'Abrir na versão anterior' : 'Ir para o Hoje'}</motion.a>
      </motion.div>
    </section>
  );
}
