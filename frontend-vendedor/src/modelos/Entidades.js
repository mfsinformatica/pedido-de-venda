import { SecurityGuard } from '../security/SecurityGuard';

export class Categorias {
  constructor({ id = null, nome = '', descricao = '' }) {
    this.id = id;
    this.nome = SecurityGuard.sanitizeInput(nome);
    this.descricao = SecurityGuard.sanitizeInput(descricao);
  }
}

export class Representantes {
  constructor({ id = null, codigo = '', nome = '', email = '', telefone = '', percentual_comissao = 5 }) {
    this.id = id;
    this.codigo = SecurityGuard.sanitizeInput(codigo);
    this.nome = SecurityGuard.sanitizeInput(nome);
    this.email = SecurityGuard.sanitizeInput(email);
    this.telefone = SecurityGuard.sanitizeInput(telefone);
    this.percentual_comissao = Number(percentual_comissao) || 0;
  }
}

export class Clientes {
  constructor({
    id = null,
    cnpj_cpf = '',
    razao_social = '',
    nome_fantasia = '',
    cep = '',
    logradouro = '',
    numero = '',
    bairro = '',
    cidade = '',
    uf = '',
    telefone = '',
    email = '',
    limite_credito = 0,
    sincronizado = 0
  }) {
    this.id = id;
    this.cnpj_cpf = SecurityGuard.sanitizeInput(cnpj_cpf);
    this.razao_social = SecurityGuard.sanitizeInput(razao_social);
    this.nome_fantasia = SecurityGuard.sanitizeInput(nome_fantasia);
    this.cep = SecurityGuard.sanitizeInput(cep);
    this.logradouro = SecurityGuard.sanitizeInput(logradouro);
    this.numero = SecurityGuard.sanitizeInput(numero);
    this.bairro = SecurityGuard.sanitizeInput(bairro);
    this.cidade = SecurityGuard.sanitizeInput(cidade);
    this.uf = SecurityGuard.sanitizeInput(uf);
    this.telefone = SecurityGuard.sanitizeInput(telefone);
    this.email = SecurityGuard.sanitizeInput(email);
    this.limite_credito = Number(limite_credito) || 0;
    this.sincronizado = Number(sincronizado);
  }

  validar() {
    if (!this.cnpj_cpf || this.cnpj_cpf.replace(/\D/g, '').length < 11) {
      throw new Error('CPF ou CNPJ inválido.');
    }
    if (!this.razao_social || this.razao_social.length < 3) {
      throw new Error('Razão Social é obrigatória.');
    }
    return true;
  }
}

export class Produtos {
  constructor({
    id = null,
    codigo_barras = '',
    nome = '',
    descricao = '',
    categoria_id = null,
    preco_venda = 0,
    estoque_atual = 0,
    aliq_icms = 18,
    aliq_ibs = 0.1,
    aliq_cbs = 0.9,
    aliq_is = 0,
    imagens = '[]'
  }) {
    this.id = id;
    this.codigo_barras = SecurityGuard.sanitizeInput(codigo_barras);
    this.nome = SecurityGuard.sanitizeInput(nome);
    this.descricao = SecurityGuard.sanitizeInput(descricao);
    this.categoria_id = categoria_id;
    this.preco_venda = Number(preco_venda) || 0;
    this.estoque_atual = Number(estoque_atual) || 0;
    this.aliq_icms = Number(aliq_icms) || 0;
    this.aliq_ibs = Number(aliq_ibs) || 0;
    this.aliq_cbs = Number(aliq_cbs) || 0;
    this.aliq_is = Number(aliq_is) || 0;
    this.imagens = typeof imagens === 'string' ? JSON.parse(imagens || '[]') : imagens;
  }
}

export class ItemPedido {
  constructor({ produto, quantidade = 1, preco_unitario = null }) {
    this.produto = produto instanceof Produtos ? produto : new Produtos(produto);
    this.quantidade = Number(quantidade) || 1;
    this.preco_unitario = preco_unitario !== null ? Number(preco_unitario) : this.produto.preco_venda;
  }

  get subtotalBruto() {
    return Number((this.quantidade * this.preco_unitario).toFixed(2));
  }

  get valorIcms() {
    return Number(((this.subtotalBruto * this.produto.aliq_icms) / 100).toFixed(2));
  }

  get valorIbsCbs() {
    const aliqTotal = this.produto.aliq_ibs + this.produto.aliq_cbs;
    return Number(((this.subtotalBruto * aliqTotal) / 100).toFixed(2));
  }

  get valorIs() {
    return Number(((this.subtotalBruto * this.produto.aliq_is) / 100).toFixed(2));
  }

  get totalImpostos() {
    return Number((this.valorIcms + this.valorIbsCbs + this.valorIs).toFixed(2));
  }

  get subtotalLiquido() {
    return Number((this.subtotalBruto + this.valorIbsCbs + this.valorIs).toFixed(2));
  }
}

export class Pedidos {
  constructor({
    id = null,
    cliente_id = null,
    representante_id = null,
    data_emissao = new Date().toISOString(),
    status = 'NOVO',
    observacoes = '',
    sincronizado = 0,
    itens = []
  }) {
    this.id = id;
    this.cliente_id = cliente_id;
    this.representante_id = representante_id;
    this.data_emissao = data_emissao;
    this.status = status;
    this.observacoes = SecurityGuard.sanitizeInput(observacoes);
    this.sincronizado = Number(sincronizado);
    this.itens = itens.map((i) => (i instanceof ItemPedido ? i : new ItemPedido(i)));
  }

  get subtotal() {
    return Number(this.itens.reduce((acc, item) => acc + item.subtotalBruto, 0).toFixed(2));
  }

  get totalImpostos() {
    return Number(this.itens.reduce((acc, item) => acc + item.totalImpostos, 0).toFixed(2));
  }

  get valorTotal() {
    return Number(this.itens.reduce((acc, item) => acc + item.subtotalLiquido, 0).toFixed(2));
  }

  validar() {
    if (!this.cliente_id) throw new Error('Selecione um cliente para o pedido.');
    if (!this.itens || this.itens.length === 0) throw new Error('Adicione ao menos um produto ao pedido.');
    for (const item of this.itens) {
      if (item.quantidade <= 0) throw new Error(`Quantidade inválida para ${item.produto.nome}.`);
      if (item.quantidade > item.produto.estoque_atual) {
        throw new Error(`Estoque insuficiente para ${item.produto.nome} (Disponível: ${item.produto.estoque_atual}).`);
      }
    }
    return true;
  }
}

