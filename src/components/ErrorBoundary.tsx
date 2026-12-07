import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Erro inesperado na interface.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF7F1] text-[#14161A] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#FFFDF9] border border-[#EFE7DA] p-8 space-y-4">
            <p className="text-xs uppercase tracking-[0.18em] text-[#8A8378]">Aviso do Sistema</p>
            <h1 className="font-display text-3xl font-medium">Não foi possível carregar esta seção</h1>
            <p className="text-sm text-[#8A8378] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-[#14161A] text-[#FAF7F1] text-xs uppercase tracking-[0.18em] hover:bg-[#B08D4C] transition-colors cursor-pointer"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
