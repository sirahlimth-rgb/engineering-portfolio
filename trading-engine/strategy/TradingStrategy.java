package strategy;

import java.util.List;
import model.PriceData;
import model.TradeSignal;

public interface TradingStrategy {
    String getStrategyName();
    TradeSignal generateSignal(List<PriceData> priceHistory, int currentIndex);
}