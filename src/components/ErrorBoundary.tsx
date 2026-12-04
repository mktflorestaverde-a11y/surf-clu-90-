import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMsg = error instanceof Error ? error.message : String(error);
    return { hasError: true, message: rawMsg };
  }

  override componentDidCatch(error: unknown) {
    console.error('SURF CLUB ErrorBoundary:', error);
  }

  override render() {
    if (this.state.hasError) {
      let friendly = 'Ocorreu uma falha inesperada na aplicação.';
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly =
          'Permissão insuficiente no banco de dados para esta operação. Faça login com a conta autorizada ou recarregue a página.';
      }
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 p-8 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-widest text-rose-600 mb-2">
              SURF CLUB · Diagnóstico de Sistema
            </p>
            <h1 className="font-display text-3xl font-bold text-slate-900 mb-3">
              Não foi possível concluir a operação
            </h1>
            <p className="text-sm text-slate-600 mb-6">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 px-5 bg-[#08182E] hover:bg-[#0B63CE] text-white text-xs font-semibold uppercase tracking-wide"
            >
              Recarregar Loja
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
