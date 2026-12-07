package model;

public class TradeSignal {
    public enum SignalType {
        BUY, SELL, HOLD
    }

    private SignalType signalType;
    private String reason;

    public TradeSignal(SignalType signalType, String reason) {
        this.signalType = signalType;
        this.reason = reason;
    }

    public SignalType getSignalType() {
        return signalType;
    }

    public String getReason() {
        return reason;
    }

    @Override
    public String toString() {
        return signalType + " - " + reason;
    }
}