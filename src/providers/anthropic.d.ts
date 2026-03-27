declare module '@anthropic-ai/sdk' {
  export default class Anthropic {
    constructor(options: { apiKey: string });
    messages: {
      create(params: any): Promise<any>;
      stream(params: any): any;
    };
  }
}
