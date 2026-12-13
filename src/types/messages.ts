export interface Sender {
  senderId: string;
  displayName: string;
}

export interface ChatMessage {
  sender: Sender;
  messageId: string;
  sentDate: string;
  text: string;
}

export interface Conversation {
  id: string;
  contactName: string;
  title: string;
  messages: ChatMessage[];
}
