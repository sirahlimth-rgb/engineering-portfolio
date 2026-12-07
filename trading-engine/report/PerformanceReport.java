package report;

import model.Portfolio;

public class PerformanceReport {

    public void printReport(String stockName,
                            int quantity,
                            double initialCash,
                            Portfolio portfolio,
                            double latestStockPrice,
                            int dataYear) {

        double finalPortfolioValue = portfolio.calculateFinalValue(latestStockPrice);
        double profitLoss = finalPortfolioValue - initialCash;
        double returnPercent = (profitLoss / initialCash) * 100;

        System.out.println();
        System.out.println("===== PERFORMANCE REPORT =====");
        System.out.println("Year: " + dataYear);
        System.out.println("Selected Stock: " + stockName);
        System.out.println("Quantity: " + quantity);
        System.out.printf("Initial Cash: %.2f\n", initialCash);
        System.out.printf("Remaining Cash: %.2f\n", portfolio.getCash());
        System.out.printf("Latest Stock Price: %.2f\n", latestStockPrice);
        System.out.printf("Final Portfolio Value: %.2f\n", finalPortfolioValue);
        System.out.printf("Profit / Loss: %+,.3f\n", profitLoss);
        System.out.printf("Return: %+,.2f%%\n", returnPercent);
    }
}