package model;

import java.util.ArrayList;
import java.util.List;

public class Stock {
    private String symbol;
    private String companyName;
    private List<PriceData> priceHistory;

    public Stock(String symbol, String companyName) {
        this.symbol = symbol;
        this.companyName = companyName;
        this.priceHistory = new ArrayList<>();
    }

    public void addPriceData(PriceData data) {
        priceHistory.add(data);
    }

    public String getSymbol() {
        return symbol;
    }

    public String getCompanyName() {
        return companyName;
    }

    public List<PriceData> getPriceHistory() {
        return priceHistory;
    }

    public PriceData getLatestPriceData() {
        if (priceHistory.isEmpty()) {
            return null;
        }
        return priceHistory.get(priceHistory.size() - 1);
    }
}